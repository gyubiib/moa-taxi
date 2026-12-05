// 1번 파트(메인) 자동매칭: 조건에 맞는 방을 잘 맞는 순서로 최대 3개 추천
// GET /api/rooms/recommend?region=&oLat=&oLng=&dLat=&dLng=&time=ISO&male=&female=&pref=&size=
// 응답: { rooms: RecommendedRoomDto[] }
import { ApiError, handle, json, requireUser } from "@/lib/api";
import { checkCompanion, intIn, isGenderPref, type GenderPref } from "@/lib/companion";
import { db } from "@/lib/db";
import { haversineKm } from "@/lib/fare";
import { isMatch } from "@/lib/match";
import { rankScore, RECOMMEND_LIMIT, type RecommendedRoomDto } from "@/lib/recommend";
import { getRegion, SERVICE_CONFIG } from "@/lib/regions";
import { findRoom, occupiedOf, prefOf, toDetail } from "@/lib/rooms";

function num(v: string | null) {
  const n = Number(v);
  return v !== null && v !== "" && Number.isFinite(n) ? n : null;
}

export const GET = handle(async (req: Request) => {
  const user = await requireUser();
  const sp = new URL(req.url).searchParams;
  const regionId = sp.get("region") ?? "";
  const [oLat, oLng, dLat, dLng] = ["oLat", "oLng", "dLat", "dLng"].map((k) => num(sp.get(k)));
  const departAt = new Date(sp.get("time") ?? "");
  if (!getRegion(regionId) || oLat === null || oLng === null || dLat === null || dLng === null || Number.isNaN(departAt.getTime())) {
    throw new ApiError(400, "출발지·도착지·출발 시간을 확인해 주세요.");
  }
  const cap = SERVICE_CONFIG.vehicleCapacity;
  const maleCount = intIn(sp.get("male"), cap);
  const femaleCount = intIn(sp.get("female"), cap);
  const rawPref = sp.get("pref");
  const genderPref: GenderPref = isGenderPref(rawPref) ? rawPref : "ANY";
  const teamSize = maleCount + femaleCount || Math.min(cap, Math.max(1, intIn(sp.get("size"), cap)));
  const team = { maleCount, femaleCount, genderPref };

  const rooms = await db.room.findMany({
    where: { regionId, status: "RECRUITING", departAt: { gte: new Date(Date.now() - 5 * 60 * 1000) } },
    include: { members: true },
  });

  const candidates = rooms
    .filter((r) => !r.members.some((m) => m.userId === user.id))
    .filter((r) =>
      isMatch(
        { ...r, occupied: occupiedOf(r) },
        { regionId, originLat: oLat, originLng: oLng, destLat: dLat, destLng: dLng, departAt, teamSize },
      ),
    )
    .filter(
      (r) => checkCompanion(r.members.map((m) => ({ maleCount: m.maleCount, femaleCount: m.femaleCount, genderPref: prefOf(m) })), team).ok,
    )
    .map((r) => {
      const match = {
        originKm: Math.round(haversineKm(r.originLat, r.originLng, oLat, oLng) * 10) / 10,
        destKm: Math.round(haversineKm(r.destLat, r.destLng, dLat, dLng) * 10) / 10,
        diffMin: Math.round((r.departAt.getTime() - departAt.getTime()) / 60000),
      };
      return { id: r.id, match, score: rankScore(match, occupiedOf(r), r.capacity) };
    })
    .sort((a, b) => a.score - b.score)
    .slice(0, RECOMMEND_LIMIT);

  const result: RecommendedRoomDto[] = [];
  for (const c of candidates) {
    const d = toDetail(await findRoom(c.id), user, teamSize);
    result.push({ ...d, match: c.match });
  }
  return json({ rooms: result });
});

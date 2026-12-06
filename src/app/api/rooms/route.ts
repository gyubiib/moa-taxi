import { ApiError, handle, json, readJson, requireUser } from "@/lib/api";
import { db } from "@/lib/db";
import { estimateRoadKm } from "@/lib/fare";
import { isMatch } from "@/lib/match";
import { resolveTripRegion, SERVICE_CONFIG } from "@/lib/regions";
import { checkMessage } from "@/lib/moderation";
import { occupiedOf, systemMessage, toSummary } from "@/lib/rooms";
import { memberData, parseTeam, teamText, type TeamBody } from "@/lib/teamInput";

function num(v: string | null) {
  const n = Number(v);
  return v !== null && v !== "" && Number.isFinite(n) ? n : null;
}

/**
 * 방 목록 (2번 파트에서 사용)
 * GET /api/rooms?region=jeju&oLat=&oLng=&dLat=&dLng=&time=ISO&size=2
 * 응답: { rooms: (RoomSummaryDto & { matched: boolean })[] } — 조건에 맞는 방이 먼저 온다.
 */
export const GET = handle(async (req: Request) => {
  await requireUser();
  const url = new URL(req.url);
  const regionId = url.searchParams.get("region") ?? "";
  const oLat = num(url.searchParams.get("oLat"));
  const oLng = num(url.searchParams.get("oLng"));
  const dLat = num(url.searchParams.get("dLat"));
  const dLng = num(url.searchParams.get("dLng"));
  const time = url.searchParams.get("time");
  const size = num(url.searchParams.get("size")) ?? 1;

  const since = new Date(Date.now() - 60 * 60 * 1000); // 1시간 전 출발까지는 표시
  const rooms = await db.room.findMany({
    where: { ...(regionId ? { regionId } : {}), departAt: { gte: since } },
    include: { host: true, driver: true, members: { include: { user: true } } },
    orderBy: { departAt: "asc" },
  });

  const canMatch = oLat !== null && oLng !== null && dLat !== null && dLng !== null && time && regionId;
  const result = rooms.map((r) => ({
    ...toSummary(r),
    matched: canMatch
      ? isMatch(
          { ...r, occupied: occupiedOf(r) },
          {
            regionId,
            originLat: oLat!,
            originLng: oLng!,
            destLat: dLat!,
            destLng: dLng!,
            departAt: new Date(time!),
            teamSize: size,
          },
        )
      : false,
  }));
  result.sort((a, b) => Number(b.matched) - Number(a.matched));
  return json({ rooms: result });
});

const DESCRIPTION_MAX = 200;

interface CreateBody extends TeamBody {
  regionId?: string;
  originName?: string;
  originLat?: number;
  originLng?: number;
  destName?: string;
  destLat?: number;
  destLng?: number;
  departAt?: string;
  description?: string; // 방 소개 (선택, 200자)
}

/**
 * 방 만들기: 만든 사람이 방장으로 바로 참여한다. 응답: { id }
 * 팀 정보(maleCount, femaleCount, genderPref, luggageLarge, luggageSmall)와 방 소개(description, 200자)는 선택 — 팀 정보는 참여 API와 같다
 */
export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  if (user.role === "DRIVER") throw new ApiError(403, "기사님 계정으로는 승객 방을 만들 수 없어요.");
  const b = await readJson<CreateBody>(req);

  const coords = [b.originLat, b.originLng, b.destLat, b.destLng].map(Number);
  if (coords.some((c) => !Number.isFinite(c))) throw new ApiError(400, "출발지와 도착지를 선택해 주세요.");
  const [originLat, originLng, destLat, destLng] = coords;
  const originName = String(b.originName ?? "").trim().slice(0, 60);
  const destName = String(b.destName ?? "").trim().slice(0, 60);
  if (!originName || !destName) throw new ApiError(400, "출발지와 도착지를 선택해 주세요.");

  // 지역(요금·통화)은 브라우저가 보낸 값이 아니라 좌표로 판단한다
  const trip = resolveTripRegion({ lat: originLat, lng: originLng }, { lat: destLat, lng: destLng });
  if (!trip.ok) throw new ApiError(400, trip.error);
  const region = trip.region;

  const distanceKm = estimateRoadKm(originLat, originLng, destLat, destLng);
  if (distanceKm < 0.5) throw new ApiError(400, "출발지와 도착지가 너무 가까워요.");

  const departAt = new Date(String(b.departAt));
  if (Number.isNaN(departAt.getTime())) throw new ApiError(400, "출발 시간을 선택해 주세요.");
  if (departAt.getTime() < Date.now() - 5 * 60 * 1000) throw new ApiError(400, "지난 시간으로는 방을 만들 수 없어요.");

  const team = parseTeam(b);
  const description = String(b.description ?? "").trim().slice(0, DESCRIPTION_MAX);
  if (description) {
    const check = checkMessage(description); // 채팅과 같은 금지어 검사
    if (!check.ok) throw new ApiError(400, check.message);
  }

  const room = await db.$transaction(async (tx) => {
    const created = await tx.room.create({
      data: {
        regionId: region.id,
        originName,
        originLat,
        originLng,
        destName,
        destLat,
        destLng,
        distanceKm,
        departAt,
        capacity: SERVICE_CONFIG.vehicleCapacity,
        hostId: user.id,
        description: description || null,
        members: { create: { userId: user.id, ...memberData(team, null, null) } },
      },
    });
    await systemMessage(created.id, `${user.name}님(${teamText(team)})이 방을 만들었어요. 탑승 장소와 시간을 채팅으로 정해 보세요!`, tx);
    return created;
  });
  return json({ id: room.id }, 201);
});

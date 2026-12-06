// 2번 파트(방 목록) 전용 API
// GET /api/rooms/browse?region=jeju&size=2&male=1&female=1&pref=ANY
// 응답: { rooms: BrowseRoomDto[] } — 출발 시간 순.
// 기존 GET /api/rooms 응답에 없는 좌표·거리·보는 사람 기준 요금·내 참여 여부·성별 조건·짐·경유지·방 소개를 함께 준다.
// male/female/pref(1번 메인에서 입력한 우리 팀 정보)를 주면, 선호 합승 조건 때문에 못 타는 방은 joinBlock 에 이유를 담는다.
import { handle, json, requireUser } from "@/lib/api";
import { checkCompanion, intIn, isGenderPref } from "@/lib/companion";
import { db } from "@/lib/db";
import { syncDriverCalls } from "@/lib/driverCall";
import { getRegion, SERVICE_CONFIG } from "@/lib/regions";
import type { BrowseRoomDto } from "@/lib/roomList";
import { prefOf, toDetail } from "@/lib/rooms";

export const GET = handle(async (req: Request) => {
  const user = await requireUser();
  await syncDriverCalls(); // 출발 20분 전 급한 콜 확인 (조원 구현, src/lib/driverCall.ts)
  const sp = new URL(req.url).searchParams;
  const regionId = sp.get("region") ?? "";
  const cap = SERVICE_CONFIG.vehicleCapacity;
  const maleCount = intIn(sp.get("male"), cap);
  const femaleCount = intIn(sp.get("female"), cap);
  const rawPref = sp.get("pref");
  const team = { maleCount, femaleCount, genderPref: isGenderPref(rawPref) ? rawPref : ("ANY" as const) };
  const rawSize = Number(sp.get("size"));
  const size = maleCount + femaleCount || (Number.isInteger(rawSize) && rawSize >= 1 ? Math.min(rawSize, cap) : 1);

  const since = new Date(Date.now() - 60 * 60 * 1000); // 기존 방 목록 API와 같이 1시간 전 출발까지 표시
  const rooms = await db.room.findMany({
    where: { ...(regionId && getRegion(regionId) ? { regionId } : {}), departAt: { gte: since }, completedAt: null },
    include: { host: true, driver: true, members: { include: { user: true }, orderBy: { joinedAt: "asc" } } },
    orderBy: { departAt: "asc" },
  });

  const result: BrowseRoomDto[] = [];
  for (const room of rooms) {
    if (!getRegion(room.regionId) || room.members.length === 0) continue; // 지역 설정이 없거나 빈 방은 건너뛴다
    const d = toDetail(room, user, size);
    const compat = d.me.isMember
      ? ({ ok: true } as const)
      : checkCompanion(room.members.map((m) => ({ maleCount: m.maleCount, femaleCount: m.femaleCount, genderPref: prefOf(m) })), team);
    result.push({
      id: d.id,
      regionId: d.regionId,
      regionName: d.regionName,
      overseas: d.overseas,
      originName: d.originName,
      originLat: d.originLat,
      originLng: d.originLng,
      destName: d.destName,
      destLat: d.destLat,
      destLng: d.destLng,
      distanceKm: d.distanceKm,
      departAt: d.departAt,
      capacity: d.capacity,
      occupied: d.occupied,
      status: d.status,
      hasDriver: d.hasDriver,
      hostName: d.hostName,
      hostTrust: d.hostTrust,
      memberCount: d.memberCount,
      fare: d.fare,
      genderRule: d.genderRule,
      luggage: d.luggage,
      description: d.description,
      stops: d.stops,
      isMember: d.me.isMember,
      teamSize: d.me.teamSize,
      joinBlock: compat.ok ? null : compat.reason,
    });
  }
  return json({ rooms: result });
});

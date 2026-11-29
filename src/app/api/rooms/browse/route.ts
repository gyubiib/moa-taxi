// 2번 파트(방 목록) 전용 API
// GET /api/rooms/browse?region=jeju&size=2
// 응답: { rooms: BrowseRoomDto[] } — 출발 시간 순.
// 기존 GET /api/rooms 응답에 없는 좌표·거리·보는 사람 기준 요금·내 참여 여부를 함께 준다.
// (공용 API·lib은 고치지 않고 가져다 쓰기만 한다)
import { handle, json, requireUser } from "@/lib/api";
import { db } from "@/lib/db";
import { getRegion, SERVICE_CONFIG } from "@/lib/regions";
import type { BrowseRoomDto } from "@/lib/roomList";
import { toDetail } from "@/lib/rooms";

export const GET = handle(async (req: Request) => {
  const user = await requireUser();
  const url = new URL(req.url);
  const regionId = url.searchParams.get("region") ?? "";
  const rawSize = Number(url.searchParams.get("size"));
  const size = Number.isInteger(rawSize) && rawSize >= 1 ? Math.min(rawSize, SERVICE_CONFIG.vehicleCapacity) : 1;

  const since = new Date(Date.now() - 60 * 60 * 1000); // 기존 방 목록 API와 같이 1시간 전 출발까지 표시
  const rooms = await db.room.findMany({
    where: { ...(regionId && getRegion(regionId) ? { regionId } : {}), departAt: { gte: since } },
    include: { host: true, driver: true, members: { include: { user: true }, orderBy: { joinedAt: "asc" } } },
    orderBy: { departAt: "asc" },
  });

  const result: BrowseRoomDto[] = [];
  for (const room of rooms) {
    if (!getRegion(room.regionId)) continue; // 지역 설정이 없는 방은 건너뛴다
    const d = toDetail(room, user, size);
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
      isMember: d.me.isMember,
      teamSize: d.me.teamSize,
    });
  }
  return json({ rooms: result });
});

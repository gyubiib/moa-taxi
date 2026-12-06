// 4번 파트: 기사님용 방 목록
// GET /api/driver/rooms → { rooms: DriverRoomDto[] }
//   - 아직 기사님이 없는 방 (출발 시간이 지나지 않은 것)
//   - 내가 맡은 방 (최근 7일, 완료된 운행 포함)
// 운행 지역(도시·구) 필터는 화면에서 area 값으로 한다.
import { handle, json } from "@/lib/api";
import { db } from "@/lib/db";
import type { DriverRoomDto } from "@/lib/driver";
import { canDriverTake, loadCallDrivers, syncDriverCalls } from "@/lib/driverCall";
import { driverRoomInclude, myActiveRides, requireDriver, toDriverRoom } from "@/lib/driverServer";

export const GET = handle(async () => {
  const user = await requireDriver();
  await syncDriverCalls(); // 출발 20분 전 급한 콜 확인
  const now = Date.now();
  const rows = await db.room.findMany({
    where: {
      OR: [
        { driverId: null, completedAt: null, departAt: { gte: new Date(now) } },
        { driverId: user.id, departAt: { gte: new Date(now - 7 * 24 * 60 * 60 * 1000) } },
      ],
    },
    include: driverRoomInclude,
    orderBy: { departAt: "asc" },
  });
  // 급한 콜: 기사님이 아직 없고 콜이 열린 방 중 내가 받을 수 있는 방
  const me = (await loadCallDrivers()).find((d) => d.id === user.id);
  const mine = await myActiveRides(user.id); // 내 운행과 시간이 겹치는 콜은 conflict 로 표시 → 수락 불가
  const rooms = rows
    .map((r) => {
      const dto = toDriverRoom(r, user.id, mine);
      if (dto && !r.driverId && r.urgentCallAt && me) dto.urgent = canDriverTake(me, r);
      return dto;
    })
    .filter((r): r is DriverRoomDto => r !== null);
  return json({ rooms });
});

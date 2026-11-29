// 4번 파트: 기사님용 방 목록
// GET /api/driver/rooms → { rooms: DriverRoomDto[] }
//   - 아직 기사님이 없는 방 (출발 시간이 지나지 않은 것)
//   - 내가 맡은 방 (최근 7일, 완료된 운행 포함)
// 운행 지역(도시·구) 필터는 화면에서 area 값으로 한다.
import { handle, json } from "@/lib/api";
import { db } from "@/lib/db";
import type { DriverRoomDto } from "@/lib/driver";
import { driverRoomInclude, requireDriver, toDriverRoom } from "@/lib/driverServer";

export const GET = handle(async () => {
  const user = await requireDriver();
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
  const rooms = rows.map((r) => toDriverRoom(r, user.id)).filter((r): r is DriverRoomDto => r !== null);
  return json({ rooms });
});

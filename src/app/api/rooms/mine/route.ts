import { handle, json, requireUser } from "@/lib/api";
import { db } from "@/lib/db";
import { toSummary } from "@/lib/rooms";

/** 내가 참여 중인 방(승객) 또는 배정된 방(기사님) */
export const GET = handle(async () => {
  const user = await requireUser();
  const rooms = await db.room.findMany({
    where: {
      OR: [{ members: { some: { userId: user.id } } }, { driverId: user.id }],
      departAt: { gte: new Date(Date.now() - 6 * 60 * 60 * 1000) },
    },
    include: { host: true, driver: true, members: { include: { user: true } } },
    orderBy: { departAt: "asc" },
  });
  return json({ rooms: rooms.map(toSummary) });
});

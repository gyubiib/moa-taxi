// 4번 파트: 기사님이 방 수락(참여) → Room.driverId 에 기사님 id. 이때부터 3번 채팅방에 들어갈 수 있다.
import { ApiError, handle, json } from "@/lib/api";
import { db } from "@/lib/db";
import { driverTitle, passengerSeats } from "@/lib/driver";
import { conflictWith, myActiveRides, requireDriver } from "@/lib/driverServer";
import { occupiedOf, systemMessage } from "@/lib/rooms";

export const POST = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireDriver();
  const { id } = await ctx.params;

  await db.$transaction(async (tx) => {
    const room = await tx.room.findUnique({ where: { id }, include: { members: true } });
    if (!room) throw new ApiError(404, "방을 찾을 수 없어요. 삭제되었을 수 있어요.");
    if (room.driverId === user.id) throw new ApiError(409, "이미 맡은 방이에요.");
    if (room.driverId) throw new ApiError(409, "다른 기사님이 먼저 수락했어요.");
    if (room.completedAt) throw new ApiError(409, "이미 운행이 끝난 방이에요.");
    if (room.departAt.getTime() < Date.now()) throw new ApiError(409, "출발 시간이 지난 방이에요.");
    const seats = passengerSeats(user.seatCount);
    const occupied = occupiedOf(room);
    if (seats !== null && occupied > seats) {
      throw new ApiError(409, `승객이 ${occupied}명이라 ${user.seatCount}인승(승객 ${seats}명)으로는 태울 수 없어요.`);
    }

    // 내가 맡은 다른 운행과 시간(출발 ~ 예상 도착)이 겹치는 방은 맡을 수 없다
    const conflict = conflictWith(room, await myActiveRides(user.id, tx));
    if (conflict) throw new ApiError(409, `${conflict} 운행이 겹치지 않는 방만 맡을 수 있어요.`);

    // 동시에 두 기사님이 눌러도 한 명만 배정되도록 driverId 가 비어 있을 때만 바꾼다
    const { count } = await tx.room.updateMany({ where: { id, driverId: null }, data: { driverId: user.id, driverConfirmed: false } });
    if (count === 0) throw new ApiError(409, "다른 기사님이 먼저 수락했어요.");

    const car = [user.carModel, user.carNumber].filter(Boolean).join(" · ");
    await systemMessage(id, `${driverTitle(user.name)}이 배정되었어요 🚐${car ? ` (${car})` : ""}`, tx);
  });

  return json({ ok: true });
});

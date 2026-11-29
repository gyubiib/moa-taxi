// 4번 파트: 기사님 배정 취소 (출발 10분 전부터는 불가)
import { ApiError, handle, json } from "@/lib/api";
import { db } from "@/lib/db";
import { canCancelAssignment, CANCEL_LOCK_MIN, driverTitle } from "@/lib/driver";
import { findMyAssignedRoom, requireDriver } from "@/lib/driverServer";
import { systemMessage } from "@/lib/rooms";

export const POST = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireDriver();
  const { id } = await ctx.params;

  await db.$transaction(async (tx) => {
    const room = await findMyAssignedRoom(tx, id, user.id);
    if (!canCancelAssignment(room.departAt)) {
      throw new ApiError(409, `출발 ${CANCEL_LOCK_MIN}분 전부터는 배정을 취소할 수 없어요. 부득이한 경우 채팅으로 승객에게 먼저 알려 주세요.`);
    }
    await tx.room.update({ where: { id }, data: { driverId: null, driverConfirmed: false } });
    await systemMessage(id, `${driverTitle(user.name)}이 배정을 취소했어요. 다른 기사님을 기다리고 있어요.`, tx);
  });

  return json({ ok: true });
});

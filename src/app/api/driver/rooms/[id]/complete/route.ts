// 4번 파트: 운행 완료 (출발 시간이 지난 뒤에만)
// completedAt 을 채우고 모집을 마감한다. 기사님 운행 횟수만 기록한다.
// 승객 약속 지킴률 기록은 3번 파트에서 따로 구현할 예정이라 여기서는 하지 않는다.
import { ApiError, handle, json } from "@/lib/api";
import { db } from "@/lib/db";
import { canComplete } from "@/lib/driver";
import { findMyAssignedRoom, requireDriver } from "@/lib/driverServer";
import { recordRide, systemMessage } from "@/lib/rooms";

export const POST = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireDriver();
  const { id } = await ctx.params;

  await db.$transaction(async (tx) => {
    const room = await findMyAssignedRoom(tx, id, user.id);
    if (!room.driverConfirmed) throw new ApiError(409, "운행 확정을 먼저 해 주세요.");
    if (!canComplete(room.departAt)) throw new ApiError(409, "운행 완료는 출발 시간이 지난 뒤에 할 수 있어요.");
    if (room.members.length === 0) throw new ApiError(409, "탑승한 승객이 없어요.");

    await recordRide(user.id, true, tx); // 기사님 운행 횟수
    await tx.room.update({ where: { id }, data: { completedAt: new Date(), status: "CLOSED" } });
    await systemMessage(id, "운행이 완료되었어요. MOA TAXI를 이용해 주셔서 감사해요 🙏", tx);
  });

  return json({ ok: true });
});

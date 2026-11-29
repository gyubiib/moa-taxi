// 4번 파트: 기사님 참여 확정 / 확정 취소. body: { confirmed: boolean }
// 4번 기사님 화면과 3번 채팅방의 확정 버튼이 함께 사용한다.
import { handle, json, readJson } from "@/lib/api";
import { db } from "@/lib/db";
import { driverTitle } from "@/lib/driver";
import { findMyAssignedRoom, requireDriver } from "@/lib/driverServer";
import { systemMessage } from "@/lib/rooms";

export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireDriver();
  const { id } = await ctx.params;
  const { confirmed } = await readJson<{ confirmed?: boolean }>(req);
  const want = confirmed !== false;

  await db.$transaction(async (tx) => {
    const room = await findMyAssignedRoom(tx, id, user.id);
    if (room.driverConfirmed === want) return;
    await tx.room.update({ where: { id }, data: { driverConfirmed: want } });
    await systemMessage(id, want ? `${driverTitle(user.name)}이 운행을 확정했어요 ✅` : `${driverTitle(user.name)}이 운행 확정을 취소했어요.`, tx);
  });

  return json({ confirmed: want });
});

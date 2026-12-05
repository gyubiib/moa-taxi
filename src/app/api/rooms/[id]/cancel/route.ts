// 방 취소: 기사님이 배정되지 않은 방에서 참여자 누구나. 방과 채팅이 모두 지워지고, 다른 참여자 화면에는 "취소된 방" 안내가 나온다
import { ApiError, handle, json, requireUser } from "@/lib/api";
import { db } from "@/lib/db";

export const POST = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { id } = await ctx.params;

  await db.$transaction(async (tx) => {
    const room = await tx.room.findUnique({ where: { id }, include: { members: true } });
    if (!room) throw new ApiError(404, "방을 찾을 수 없어요.");
    if (!room.members.some((m) => m.userId === user.id)) throw new ApiError(403, "방 참여자만 방을 취소할 수 있어요.");
    if (room.driverId) throw new ApiError(409, "기사님이 배정된 방은 취소할 수 없어요. 기사님과 채팅으로 상의해 주세요.");
    if (room.completedAt) throw new ApiError(409, "이미 운행이 끝난 방이에요.");
    await tx.room.delete({ where: { id } }); // 참여자·메시지는 함께 지워진다 (onDelete: Cascade)
  });

  return json({ ok: true });
});

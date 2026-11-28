import { ApiError, handle, json, requireUser } from "@/lib/api";
import { db } from "@/lib/db";
import { systemMessage } from "@/lib/rooms";

/** 방 나가기. 모집 완료 후에는 나갈 수 없고, 참여 확정한 팀은 확정을 먼저 취소해야 한다. */
export const POST = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { id } = await ctx.params;

  const result = await db.$transaction(async (tx) => {
    const room = await tx.room.findUnique({
      where: { id },
      include: { members: { orderBy: { joinedAt: "asc" }, include: { user: true } } },
    });
    if (!room) throw new ApiError(404, "방을 찾을 수 없어요.");
    const mine = room.members.find((m) => m.userId === user.id);
    if (!mine) throw new ApiError(400, "참여 중인 방이 아니에요.");
    if (room.status !== "RECRUITING") throw new ApiError(409, "모집이 완료된 방에서는 나갈 수 없어요.");
    if (mine.confirmed) throw new ApiError(409, "참여 확정을 먼저 취소해 주세요.");

    const others = room.members.filter((m) => m.userId !== user.id);
    if (others.length === 0) {
      // 마지막 사람이 나가면 방을 없앤다
      await tx.room.delete({ where: { id } });
      return { deleted: true };
    }

    await tx.roomMember.delete({ where: { id: mine.id } });
    if (room.hostId === user.id) {
      const next = others[0];
      await tx.room.update({ where: { id }, data: { hostId: next.userId } });
      await systemMessage(id, `${user.name}님이 나갔어요. 이제 ${next.user.name}님이 방장이에요.`, tx);
    } else {
      await systemMessage(id, `${user.name}님(${mine.teamSize}명)이 나갔어요. 1인당 금액이 다시 계산되었어요.`, tx);
    }
    return { deleted: false };
  });

  return json(result);
});

import { ApiError, handle, json, requireUser } from "@/lib/api";
import { db } from "@/lib/db";
import { findRoom, systemMessage, toDetail } from "@/lib/rooms";

/** 방장이 모집 마감. 현재 참여자 전원이 참여 확정을 해야 마감할 수 있다. */
export const POST = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { id } = await ctx.params;

  await db.$transaction(async (tx) => {
    const room = await tx.room.findUnique({ where: { id }, include: { members: { include: { user: true } } } });
    if (!room) throw new ApiError(404, "방을 찾을 수 없어요.");
    if (room.hostId !== user.id) throw new ApiError(403, "방장만 모집을 마감할 수 있어요.");
    if (room.status !== "RECRUITING") throw new ApiError(409, "이미 모집이 완료된 방이에요.");
    const waiting = room.members.filter((m) => !m.confirmed);
    if (waiting.length > 0) {
      throw new ApiError(409, `아직 확정하지 않은 사람이 있어요: ${waiting.map((m) => m.user.name).join(", ")}`);
    }
    await tx.room.update({ where: { id }, data: { status: "CLOSED" } });
    await systemMessage(id, "방장이 모집을 마감했어요. 인원과 요금이 확정되었어요 🎉", tx);
  });

  return json({ room: toDetail(await findRoom(id), user) });
});

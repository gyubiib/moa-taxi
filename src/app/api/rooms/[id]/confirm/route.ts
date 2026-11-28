import { ApiError, handle, json, readJson, requireUser } from "@/lib/api";
import { db } from "@/lib/db";
import { autoCloseIfReady, findRoom, systemMessage, toDetail } from "@/lib/rooms";

/** 참여 확정 / 확정 취소. body: { confirmed: boolean } */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const { confirmed } = await readJson<{ confirmed?: boolean }>(req);
  const want = confirmed !== false;

  await db.$transaction(async (tx) => {
    const room = await tx.room.findUnique({ where: { id }, include: { members: true } });
    if (!room) throw new ApiError(404, "방을 찾을 수 없어요.");
    const mine = room.members.find((m) => m.userId === user.id);
    if (!mine) throw new ApiError(403, "방에 참여한 사람만 확정할 수 있어요.");
    if (room.status !== "RECRUITING") throw new ApiError(409, "이미 모집이 완료된 방이에요.");
    if (mine.confirmed === want) return;

    await tx.roomMember.update({ where: { id: mine.id }, data: { confirmed: want } });
    await systemMessage(id, want ? `${user.name}님이 참여를 확정했어요 ✅` : `${user.name}님이 참여 확정을 취소했어요.`, tx);
    if (want) await autoCloseIfReady(id, tx);
  });

  return json({ room: toDetail(await findRoom(id), user) });
});

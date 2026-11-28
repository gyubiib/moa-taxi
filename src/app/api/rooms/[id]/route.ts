import { handle, json, requireUser } from "@/lib/api";
import { findRoom, toDetail } from "@/lib/rooms";

/** 방 상세. ?size=N 이면 참여 전 사용자에게 N명으로 참여했을 때의 요금을 보여준다 */
export const GET = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const size = Number(new URL(req.url).searchParams.get("size")) || 1;
  const room = await findRoom(id);
  return json({ room: toDetail(room, user, size) });
});

import { ApiError, handle, json, readJson, requireUser } from "@/lib/api";
import { db } from "@/lib/db";
import { releaseDriverIfOverSeats } from "@/lib/driverServer";
import { autoCloseIfReady, findRoom, occupiedOf, systemMessage, toDetail } from "@/lib/rooms";

export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const { teamSize: raw } = await readJson<{ teamSize?: number }>(req);
  const teamSize = Number(raw);
  if (user.role === "DRIVER") throw new ApiError(403, "기사님 계정으로는 승객으로 참여할 수 없어요.");
  if (!Number.isInteger(teamSize) || teamSize < 1) throw new ApiError(400, "팀 인원을 선택해 주세요.");

  await db.$transaction(async (tx) => {
    const room = await tx.room.findUnique({ where: { id }, include: { members: true } });
    if (!room) throw new ApiError(404, "방을 찾을 수 없어요.");
    if (room.members.some((m) => m.userId === user.id)) throw new ApiError(409, "이미 참여 중인 방이에요.");
    if (room.status !== "RECRUITING") throw new ApiError(409, "모집이 완료된 방이에요.");
    const left = room.capacity - occupiedOf(room);
    if (teamSize > left) throw new ApiError(409, `남은 자리가 ${left}자리뿐이에요.`);

    await tx.roomMember.create({ data: { roomId: id, userId: user.id, teamSize } });
    await systemMessage(id, `${user.name}님(${teamSize}명)이 참여했어요. 1인당 금액이 다시 계산되었어요.`, tx);
    await releaseDriverIfOverSeats(tx, id); // 4번 파트: 기사님 차 좌석을 넘으면 배정 취소
    await autoCloseIfReady(id, tx);
  });

  return json({ room: toDetail(await findRoom(id), user) });
});

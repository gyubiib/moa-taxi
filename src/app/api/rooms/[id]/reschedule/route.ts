// 출발 시간 변경: 기사님이 배정되지 않은 방에서 참여자 누구나 (출발 20분 전 "기사님 없음" 안내 후 주로 사용)
// body: { departAt: ISO } → 참여 확정이 모두 풀리고, 급한 콜도 새 시간 기준으로 다시 확인한다
import { ApiError, handle, json, readJson, requireUser } from "@/lib/api";
import { checkReschedule } from "@/lib/callRules";
import { db } from "@/lib/db";
import { timeZoneOf } from "@/lib/eta";
import { findRoom, systemMessage, toDetail } from "@/lib/rooms";

/** 현지 시각 "12월 4일 (금) 오후 5:40" */
function localTime(d: Date, regionId: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: timeZoneOf(regionId),
    month: "long",
    day: "numeric",
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(d);
}

export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const { departAt: raw } = await readJson<{ departAt?: string }>(req);
  const departAt = new Date(String(raw));
  const check = checkReschedule(departAt, new Date());
  if (!check.ok) throw new ApiError(400, check.error);

  await db.$transaction(async (tx) => {
    const room = await tx.room.findUnique({ where: { id }, include: { members: true } });
    if (!room) throw new ApiError(404, "방을 찾을 수 없어요.");
    if (!room.members.some((m) => m.userId === user.id)) throw new ApiError(403, "방 참여자만 출발 시간을 바꿀 수 있어요.");
    if (room.driverId) throw new ApiError(409, "기사님이 배정된 방은 출발 시간을 바꿀 수 없어요. 채팅으로 기사님과 상의해 주세요.");
    if (room.completedAt) throw new ApiError(409, "이미 운행이 끝난 방이에요.");

    await tx.room.update({
      where: { id },
      data: { departAt, status: "RECRUITING", urgentCallAt: null, noDriverAt: null },
    });
    await tx.roomMember.updateMany({ where: { roomId: id }, data: { confirmed: false } });
    await systemMessage(
      id,
      `🕐 ${user.name}님이 출발 시간을 ${localTime(departAt, room.regionId)}(으)로 바꿨어요. 모든 팀의 참여 확정이 풀렸으니 다시 확정해 주세요.`,
      tx,
    );
  });

  return json({ room: toDetail(await findRoom(id), user) });
});

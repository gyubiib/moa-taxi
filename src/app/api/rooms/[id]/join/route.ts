import { ApiError, handle, json, readJson, requireUser } from "@/lib/api";
import { checkCompanion } from "@/lib/companion";
import { db } from "@/lib/db";
import { releaseDriverIfOverSeats } from "@/lib/driverServer";
import { autoCloseIfReady, findRoom, occupiedOf, prefOf, systemMessage, toDetail } from "@/lib/rooms";
import { memberData, parseOwnPoint, parseTeam, teamText, type TeamBody } from "@/lib/teamInput";

/**
 * 방 참여. body: { teamSize } 만 보내도 된다.
 * 선택: maleCount, femaleCount, genderPref(ANY|MALE_ONLY|FEMALE_ONLY), luggageLarge, luggageSmall,
 *       myOrigin {name,lat,lng}, myDest {name,lat,lng} — 방과 승하차 지점이 다르면 경유지로 표시된다
 */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  if (user.role === "DRIVER") throw new ApiError(403, "기사님 계정으로는 승객으로 참여할 수 없어요.");
  const body = await readJson<TeamBody>(req);
  const team = parseTeam(body);

  await db.$transaction(async (tx) => {
    const room = await tx.room.findUnique({ where: { id }, include: { members: true } });
    if (!room) throw new ApiError(404, "방을 찾을 수 없어요.");
    if (room.members.some((m) => m.userId === user.id)) throw new ApiError(409, "이미 참여 중인 방이에요.");
    if (room.status !== "RECRUITING") throw new ApiError(409, "모집이 완료된 방이에요.");
    const left = room.capacity - occupiedOf(room);
    if (team.teamSize > left) throw new ApiError(409, `남은 자리가 ${left}자리뿐이에요.`);
    const compat = checkCompanion(
      room.members.map((m) => ({ maleCount: m.maleCount, femaleCount: m.femaleCount, genderPref: prefOf(m) })),
      team,
    );
    if (!compat.ok) throw new ApiError(409, compat.reason);

    const origin = parseOwnPoint(body.myOrigin, { lat: room.originLat, lng: room.originLng });
    const dest = parseOwnPoint(body.myDest, { lat: room.destLat, lng: room.destLng });
    await tx.roomMember.create({ data: { roomId: id, userId: user.id, ...memberData(team, origin, dest) } });

    const stops = [origin && `승차: ${origin.name}`, dest && `하차: ${dest.name}`].filter(Boolean).join(", ");
    await systemMessage(
      id,
      `${user.name}님(${teamText(team)})이 참여했어요.${stops ? ` 경유지가 추가되었어요 (${stops}).` : ""} 팀당 금액이 다시 계산되었어요.`,
      tx,
    );
    await releaseDriverIfOverSeats(tx, id); // 4번 파트: 기사님 차 좌석을 넘으면 배정 취소
    await autoCloseIfReady(id, tx);
  });

  return json({ room: toDetail(await findRoom(id), user) });
});

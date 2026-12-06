import "server-only";
import type { Message, Prisma, User } from "@prisma/client";
import { ApiError } from "./api";
import { db } from "./db";
import { isGenderPref, roomGenderRule, sumLuggage, type GenderPref } from "./companion";
import { calculateFare } from "./fare";
import { callState } from "./callRules";
import { planStops } from "./route";
import { getRegion } from "./regions";
import { trustOf } from "./trust";
import type { MessageDto, RoomDetailDto, RoomStatus, RoomSummaryDto } from "./types";

const roomInclude = {
  host: true,
  driver: true,
  members: { include: { user: true }, orderBy: { joinedAt: "asc" } },
} satisfies Prisma.RoomInclude;

export type RoomWithRelations = Prisma.RoomGetPayload<{ include: typeof roomInclude }>;

export async function findRoom(roomId: string): Promise<RoomWithRelations> {
  const room = await db.room.findUnique({ where: { id: roomId }, include: roomInclude });
  if (!room) throw new ApiError(404, "방을 찾을 수 없어요. 삭제되었을 수 있어요.");
  return room;
}

export function occupiedOf(room: { members: { teamSize: number }[] }) {
  return room.members.reduce((sum, m) => sum + m.teamSize, 0);
}

export function toSummary(room: RoomWithRelations): RoomSummaryDto {
  const region = getRegion(room.regionId);
  return {
    id: room.id,
    regionId: room.regionId,
    regionName: region?.name ?? room.regionId,
    overseas: region?.overseas ?? false,
    originName: room.originName,
    destName: room.destName,
    departAt: room.departAt.toISOString(),
    capacity: room.capacity,
    occupied: occupiedOf(room),
    status: room.status as RoomStatus,
    hasDriver: !!room.driverId,
    hostName: room.host.name,
    hostTrust: trustOf(room.host),
    memberCount: room.members.length,
    genderRule: roomGenderRule(room.members.map((m) => ({ genderPref: prefOf(m) }))),
    luggage: sumLuggage(room.members),
    description: room.description,
  };
}

export function prefOf(m: { genderPref: string }): GenderPref {
  return isGenderPref(m.genderPref) ? m.genderPref : "ANY";
}

type MemberPoints = RoomWithRelations["members"][number];
type RoomPoints = Pick<RoomWithRelations, "originName" | "originLat" | "originLng" | "destName" | "destLat" | "destLng">;

/** 팀의 승차·하차 지점 (따로 입력하지 않았으면 방의 출발지·도착지) */
export function memberTrip(room: RoomPoints, m: Pick<MemberPoints, "originName" | "originLat" | "originLng" | "destName" | "destLat" | "destLng">) {
  const ownOrigin = m.originLat !== null && m.originLng !== null;
  const ownDest = m.destLat !== null && m.destLng !== null;
  return {
    origin: ownOrigin
      ? { name: m.originName || room.originName, lat: m.originLat!, lng: m.originLng! }
      : { name: room.originName, lat: room.originLat, lng: room.originLng },
    dest: ownDest
      ? { name: m.destName || room.destName, lat: m.destLat!, lng: m.destLng! }
      : { name: room.destName, lat: room.destLat, lng: room.destLng },
  };
}

/** 방 상세 + 보는 사람 기준 요금 */
export function toDetail(room: RoomWithRelations, viewer: User, prospectiveSize = 1): RoomDetailDto {
  const region = getRegion(room.regionId);
  if (!region) throw new ApiError(500, "지역 설정을 찾을 수 없어요.");
  const mine = room.members.find((m) => m.userId === viewer.id);
  const isDriver = room.driverId === viewer.id;

  // 요금은 팀 구성으로 계산: 멤버면 지금 팀들 기준, 기사님은 지금 팀들 기준(첫 팀 시점),
  // 아직 참여 전인 승객은 우리 팀이 마지막 팀으로 들어갔을 때 기준
  const teamSize = mine ? mine.teamSize : Math.max(1, Math.min(prospectiveSize, room.capacity));
  const current = room.members.map((m) => m.teamSize);
  const asDriver = !mine && (isDriver || viewer.role === "DRIVER") && current.length > 0;
  const teams = mine || asDriver ? current : [...current, teamSize];
  const teamIndex = mine ? room.members.indexOf(mine) : asDriver ? 0 : teams.length - 1;
  const fare = calculateFare({ config: region.fare, distanceKm: room.distanceKm, teams, teamIndex });

  return {
    ...toSummary(room),
    originLat: room.originLat,
    originLng: room.originLng,
    destLat: room.destLat,
    destLng: room.destLng,
    distanceKm: room.distanceKm,
    hostId: room.hostId,
    driver: room.driver
      ? {
          id: room.driver.id,
          name: room.driver.name,
          trust: trustOf(room.driver),
          carModel: room.driver.carModel,
          carNumber: room.driver.carNumber,
          confirmed: room.driverConfirmed,
        }
      : null,
    members: room.members.map((m) => {
      const t = memberTrip(room, m);
      return {
        userId: m.userId,
        name: m.user.name,
        trust: trustOf(m.user),
        teamSize: m.teamSize,
        confirmed: m.confirmed,
        isHost: m.userId === room.hostId,
        maleCount: m.maleCount,
        femaleCount: m.femaleCount,
        genderPref: prefOf(m),
        luggageLarge: m.luggageLarge,
        luggageSmall: m.luggageSmall,
        originName: t.origin.name,
        destName: t.dest.name,
      };
    }),
    call: callState({
      departAt: room.departAt,
      hasDriver: !!room.driverId,
      completed: !!room.completedAt,
      urgentCallAt: room.urgentCallAt,
      noDriverAt: room.noDriverAt,
    }),
    stops: planStops(room.members.map((m) => ({ teamName: m.user.name, ...memberTrip(room, m) }))),
    allConfirmed: room.members.length > 0 && room.members.every((m) => m.confirmed),
    me: {
      isMember: !!mine,
      isHost: room.hostId === viewer.id,
      isDriver,
      teamSize,
      confirmed: mine?.confirmed ?? false,
    },
    fare,
  };
}

export function canChat(room: RoomWithRelations, userId: string) {
  return room.driverId === userId || room.members.some((m) => m.userId === userId);
}

export function toMessageDto(m: Message & { user: { id: string; name: string } | null }): MessageDto {
  return {
    id: m.id,
    type: m.type as MessageDto["type"],
    text: m.text,
    lat: m.lat,
    lng: m.lng,
    imageUrl: m.imageId ? `/api/images/${m.imageId}` : null,
    createdAt: m.createdAt.toISOString(),
    user: m.user ? { id: m.user.id, name: m.user.name } : null,
  };
}

export async function systemMessage(roomId: string, text: string, tx: Prisma.TransactionClient = db) {
  await tx.message.create({ data: { roomId, type: "SYSTEM", text } });
}

/** 자리가 다 찼고 전원이 확정했으면 자동으로 모집 완료 처리 */
export async function autoCloseIfReady(roomId: string, tx: Prisma.TransactionClient) {
  const room = await tx.room.findUnique({ where: { id: roomId }, include: { members: true } });
  if (!room || room.status !== "RECRUITING") return;
  const full = occupiedOf(room) >= room.capacity;
  const allConfirmed = room.members.length > 0 && room.members.every((m) => m.confirmed);
  if (full && allConfirmed) {
    await tx.room.update({ where: { id: roomId }, data: { status: "CLOSED" } });
    await systemMessage(roomId, "자리가 모두 차고 전원이 참여를 확정해서 모집이 완료되었어요 🎉", tx);
  }
}

/**
 * 운행이 끝났을 때 탑승 기록을 남긴다 (4번 기사님 파트에서 운행 완료 처리 시 호출).
 * onTime=false 는 지각·노쇼. 약속 지킴률 = onTimeCount / rideCount
 */
export async function recordRide(userId: string, onTime: boolean, tx: Prisma.TransactionClient = db) {
  await tx.user.update({
    where: { id: userId },
    data: { rideCount: { increment: 1 }, ...(onTime ? { onTimeCount: { increment: 1 } } : {}) },
  });
}

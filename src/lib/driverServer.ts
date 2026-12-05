// 4번 파트(기사님): 서버 전용 도우미
import "server-only";
import type { Prisma, User } from "@prisma/client";
import { ApiError, requireUser } from "./api";
import { driverTitle, passengerSeats, type DriverRoomDto, type DriverSettingsDto } from "./driver";
import { resolveArea } from "./driverAreas";
import { calculateFare } from "./fare";
import { getRegion } from "./regions";
import { occupiedOf, systemMessage } from "./rooms";
import { trustOf } from "./trust";
import type { RoomStatus } from "./types";

/** 기사님 가입 코드 (데모용 기본값, 실제 운영에서는 환경변수 DRIVER_SIGNUP_CODE 로 바꾼다) */
export const DRIVER_SIGNUP_CODE = process.env.DRIVER_SIGNUP_CODE || "MOA-DRIVER";

export const driverRoomInclude = {
  host: true,
  members: { include: { user: true }, orderBy: { joinedAt: "asc" } },
} satisfies Prisma.RoomInclude;

export type DriverRoomRow = Prisma.RoomGetPayload<{ include: typeof driverRoomInclude }>;

export async function requireDriver(): Promise<User> {
  const user = await requireUser();
  if (user.role !== "DRIVER") throw new ApiError(403, "기사님 계정만 이용할 수 있어요.");
  return user;
}

export function toDriverSettings(u: User): DriverSettingsDto {
  return {
    name: u.name,
    carModel: u.carModel,
    carNumber: u.carNumber,
    seatCount: u.seatCount,
    serviceCity: u.serviceCity,
    serviceDistrict: u.serviceDistrict,
    trust: trustOf(u),
  };
}

export function toDriverRoom(room: DriverRoomRow, driverId: string): DriverRoomDto | null {
  const region = getRegion(room.regionId);
  if (!region) return null;
  const occupied = occupiedOf(room);
  // 기사님 수입(= 총 결제액)은 방에 탄 팀 구성으로 정해진다. 팀이 없으면 한 명 기준
  const teams = room.members.length > 0 ? room.members.map((m) => m.teamSize) : [1];
  const fare = calculateFare({ config: region.fare, distanceKm: room.distanceKm, teams, teamIndex: 0 });
  return {
    id: room.id,
    regionId: room.regionId,
    regionName: region.name,
    overseas: region.overseas,
    originName: room.originName,
    originLat: room.originLat,
    originLng: room.originLng,
    destName: room.destName,
    destLat: room.destLat,
    destLng: room.destLng,
    distanceKm: room.distanceKm,
    departAt: room.departAt.toISOString(),
    capacity: room.capacity,
    occupied,
    status: room.status as RoomStatus,
    area: resolveArea(room.originLat, room.originLng),
    destArea: resolveArea(room.destLat, room.destLng),
    members: room.members.map((m) => ({
      userId: m.userId,
      name: m.user.name,
      trust: trustOf(m.user),
      teamSize: m.teamSize,
      confirmed: m.confirmed,
      isHost: m.userId === room.hostId,
    })),
    allConfirmed: room.members.length > 0 && room.members.every((m) => m.confirmed),
    assignment: room.driverId === driverId ? "mine" : "open",
    driverConfirmed: room.driverConfirmed,
    completedAt: room.completedAt ? room.completedAt.toISOString() : null,
    fare,
    urgent: false, // 기사님별로 GET /api/driver/rooms 에서 채운다
  };
}

/** 내가 배정된 방인지 확인하고 돌려준다 */
export async function findMyAssignedRoom(tx: Prisma.TransactionClient, roomId: string, driverId: string) {
  const room = await tx.room.findUnique({ where: { id: roomId }, include: { members: true } });
  if (!room) throw new ApiError(404, "방을 찾을 수 없어요. 삭제되었을 수 있어요.");
  if (room.driverId !== driverId) throw new ApiError(403, "내가 맡은 방이 아니에요.");
  if (room.completedAt) throw new ApiError(409, "이미 운행이 완료된 방이에요.");
  return room;
}

/**
 * 승객이 더 들어와 기사님 차 좌석(인승 − 1)을 넘으면 배정을 취소한다.
 * 승객 참여 API(/api/rooms/[id]/join)에서 참여 직후 호출한다. 인승을 설정하지 않은 기사님은 그대로 둔다.
 */
export async function releaseDriverIfOverSeats(tx: Prisma.TransactionClient, roomId: string) {
  const room = await tx.room.findUnique({ where: { id: roomId }, include: { members: true, driver: true } });
  if (!room?.driver || room.completedAt) return;
  const seats = passengerSeats(room.driver.seatCount);
  const occupied = occupiedOf(room);
  if (seats === null || occupied <= seats) return;
  await tx.room.update({ where: { id: roomId }, data: { driverId: null, driverConfirmed: false } });
  await systemMessage(
    roomId,
    `승객이 ${occupied}명이 되어 ${driverTitle(room.driver.name)} 차량(${room.driver.seatCount}인승, 승객 ${seats}명)으로는 태울 수 없어 배정이 취소되었어요. 다른 기사님을 기다리고 있어요.`,
    tx,
  );
}

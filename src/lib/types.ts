// 클라이언트와 서버가 함께 쓰는 API 응답 타입
import type { FareBreakdown } from "./fare";
import type { Trust } from "./trust";

export type RoomStatus = "RECRUITING" | "CLOSED";

export interface MemberDto {
  userId: string;
  name: string;
  trust: Trust;
  teamSize: number;
  confirmed: boolean;
  isHost: boolean;
}

export interface DriverDto {
  id: string;
  name: string;
  trust: Trust;
  carModel: string | null;
  carNumber: string | null;
  confirmed: boolean; // 기사님 참여 확정 (4번 파트)
}

export interface RoomSummaryDto {
  id: string;
  regionId: string;
  regionName: string;
  overseas: boolean;
  originName: string;
  destName: string;
  departAt: string;
  capacity: number;
  occupied: number;
  status: RoomStatus;
  hasDriver: boolean;
  hostName: string;
  hostTrust: Trust;
  memberCount: number;
}

export interface RoomDetailDto extends RoomSummaryDto {
  originLat: number;
  originLng: number;
  destLat: number;
  destLng: number;
  distanceKm: number;
  hostId: string;
  driver: DriverDto | null;
  members: MemberDto[];
  allConfirmed: boolean;
  me: {
    isMember: boolean;
    isHost: boolean;
    isDriver: boolean;
    teamSize: number;   // 멤버가 아니면 참여할 경우의 예상 팀 인원
    confirmed: boolean;
  };
  /** 현재 인원(멤버가 아니면 내가 참여했을 때) 기준 요금 */
  fare: FareBreakdown;
}

export interface MessageDto {
  id: number;
  type: "TEXT" | "LOCATION" | "IMAGE" | "SYSTEM";
  text: string | null;
  lat: number | null;
  lng: number | null;
  imageUrl: string | null;
  createdAt: string;
  user: { id: string; name: string } | null;
}

export interface MeDto {
  id: string;
  email: string;
  name: string;
  role: string;
  trust: Trust;
  carModel: string | null;
  carNumber: string | null;
}

// 클라이언트와 서버가 함께 쓰는 API 응답 타입
import type { CallState } from "./callRules";
import type { GenderPref, Luggage } from "./companion";
import type { FareBreakdown } from "./fare";
import type { RouteStop } from "./route";
import type { Trust } from "./trust";

export type RoomStatus = "RECRUITING" | "CLOSED";

export interface MemberDto {
  userId: string;
  name: string;
  trust: Trust;
  teamSize: number;
  confirmed: boolean;
  isHost: boolean;
  // 1번 파트에서 입력한 팀 정보 (남+여=0 이면 성별 미입력)
  maleCount: number;
  femaleCount: number;
  genderPref: GenderPref;
  luggageLarge: number;
  luggageSmall: number;
  originName: string; // 이 팀의 승차 지점 (따로 없으면 방 출발지)
  destName: string;   // 이 팀의 하차 지점 (따로 없으면 방 도착지)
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
  genderRule: GenderPref; // 방 전체 성별 조건 (탑승자 선호 중 가장 엄격한 것)
  description: string | null; // 방 소개 (방장이 작성)
  luggage: Luggage;       // 방 전체 짐 합계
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
  /** 모든 팀의 승차 → 하차 지점을 가장 짧은 순서로 정렬한 경유지 (3번 지도) */
  stops: RouteStop[];
  /** 출발 20분 전 콜 상태: URGENT(급한 콜 중) | NO_DRIVER(배정 가능한 기사님 없음 → 시간 변경·방 취소 안내) */
  call: CallState;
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

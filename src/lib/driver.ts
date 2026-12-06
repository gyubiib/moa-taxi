// 4번 파트(기사님): 클라이언트·서버 공용 규칙과 타입 (순수 함수, 단위 테스트: driver.test.ts)
import type { GenderPref, Luggage } from "./companion";
import type { AreaRef } from "./driverAreas";
import type { FareBreakdown } from "./fare";
import type { Trust } from "./trust";
import type { RouteStop } from "./route";
import type { RoomStatus } from "./types";

/** 출발 몇 분 전부터 배정 취소를 막을지 */
export const CANCEL_LOCK_MIN = 10;
export const SEAT_MIN = 4;
export const SEAT_MAX = 16;

/** 차량 인승(운전석 포함) → 태울 수 있는 승객 수. 미설정이면 null */
export function passengerSeats(seatCount: number | null | undefined): number | null {
  return seatCount ? Math.max(0, seatCount - 1) : null;
}

/** 배정 취소가 가능한지 (출발 10분 전부터는 불가) */
export function canCancelAssignment(departAt: Date, now = new Date()): boolean {
  return departAt.getTime() - now.getTime() >= CANCEL_LOCK_MIN * 60000;
}

/** 운행 완료는 출발 시간이 지난 뒤에만 할 수 있다 */
export function canComplete(departAt: Date, now = new Date()): boolean {
  return now.getTime() >= departAt.getTime();
}

/** "최동수 기사님" 은 그대로, "홍길동" → "홍길동 기사님" */
export function driverTitle(name: string): string {
  return name.trim().endsWith("기사님") ? name.trim() : `${name.trim()} 기사님`;
}

export interface DriverEarnings {
  original: number;   // 일반 운행(미터기) 요금
  revenue: number;    // MOA 운행 수입 (= 승객 총 결제액, src/lib/fare.ts)
  fee: number;        // 플랫폼 수수료
  net: number;        // 실수령
  extra: number;      // 일반 운행보다 더 받는 금액 (실수령 − 일반 요금)
  extraRate: number;  // 더 받는 비율(%), 정수
  perHour: number | null; // 실수령 ÷ 예상 운행 시간
}

export function driverEarnings(fare: FareBreakdown, durationMin?: number): DriverEarnings {
  const extra = fare.driverNet - fare.original;
  return {
    original: fare.original,
    revenue: fare.driverRevenue,
    fee: fare.platformFee,
    net: fare.driverNet,
    extra,
    extraRate: fare.original > 0 ? Math.round((extra / fare.original) * 100) : 0,
    perHour: durationMin && durationMin > 0 ? Math.round(fare.driverNet / (durationMin / 60)) : null,
  };
}

/** 참여자들의 약속 지킴률 평균(%, 내림). 기록 있는 사람이 없으면 null */
export function averagePromise(trusts: Trust[]): number | null {
  const rated = trusts.filter((t) => t.rideCount > 0);
  if (rated.length === 0) return null;
  const sum = rated.reduce((s, t) => s + Math.min(t.onTimeCount, t.rideCount) / t.rideCount, 0);
  return Math.floor((sum / rated.length) * 100);
}

/* ---------- 가입·차 설정 입력 검사 ---------- */

/** 택시운전 자격증 번호 (데모 형식: 숫자와 하이픈, 숫자 8자리 이상) */
export function checkLicense(v: string): string | null {
  const s = v.trim();
  if (!/^[0-9-]{8,20}$/.test(s) || s.replace(/-/g, "").length < 8) return "자격증 번호는 숫자 8자리 이상으로 입력해 주세요. (예: 11-23-012345)";
  return null;
}

/** 차량번호: "12가 3456", "123바 4567", "서울 12바 3456" */
export function checkCarNumber(v: string): string | null {
  if (!/^([가-힣]{2}\s?)?\d{2,3}\s?[가-힣]\s?\d{4}$/.test(v.trim())) return "차량번호 형식이 올바르지 않아요. (예: 서울 12바 3456)";
  return null;
}

export function checkCarModel(v: string): string | null {
  const s = v.trim();
  if (s.length < 2 || s.length > 30) return "차종을 2~30자로 입력해 주세요. (예: 스타리아)";
  return null;
}

export function checkSeatCount(n: number): string | null {
  if (!Number.isInteger(n) || n < SEAT_MIN || n > SEAT_MAX) return `차량 인승은 ${SEAT_MIN}~${SEAT_MAX}인승으로 설정해 주세요.`;
  return null;
}

/* ---------- API 응답 타입 ---------- */

export interface DriverSettingsDto {
  name: string;
  carModel: string | null;
  carNumber: string | null;
  seatCount: number | null;
  serviceCity: string | null;
  serviceDistrict: string | null;
  trust: Trust;
}

export interface DriverRoomMemberDto {
  userId: string;
  name: string;
  trust: Trust;
  teamSize: number;
  confirmed: boolean;
  isHost: boolean;
  maleCount: number;     // 남+여=0 이면 성별 미입력
  femaleCount: number;
  genderPref: GenderPref;
  luggageLarge: number;
  luggageSmall: number;
  originName: string;    // 이 팀의 승차 지점
  destName: string;      // 이 팀의 하차 지점
}

export type Assignment = "open" | "mine";

export interface DriverRoomDto {
  id: string;
  regionId: string;
  regionName: string;
  overseas: boolean;
  originName: string;
  originLat: number;
  originLng: number;
  destName: string;
  destLat: number;
  destLng: number;
  distanceKm: number;
  departAt: string;
  capacity: number;
  occupied: number;
  status: RoomStatus;
  area: AreaRef | null;      // 출발지 기준 도시·구
  destArea: AreaRef | null;
  members: DriverRoomMemberDto[];
  allConfirmed: boolean;
  assignment: Assignment;
  driverConfirmed: boolean;
  completedAt: string | null;
  fare: FareBreakdown;       // 현재 팀 구성 기준 (기사님 수입 = 총 결제액)
  /** 출발 20분 전 급한 콜이고, 이 기사님이 받을 수 있는 방 (운행 지역·좌석·다른 운행과 안 겹침) — src/lib/driverCall.ts */
  urgent: boolean;
  description: string | null; // 방 소개
  genderRule: GenderPref;     // 방 전체 성별 조건
  luggage: Luggage;           // 짐 합계
  stops: RouteStop[];         // 경유지 포함 승하차 순서 (src/lib/route.ts)
  /** 내가 맡은 다른 운행과 시간이 겹치면 사유 (겹치는 콜은 수락할 수 없다). 내 운행·안 겹치면 null */
  conflict: string | null;
}

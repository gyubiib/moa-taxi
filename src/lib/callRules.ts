// 출발 20분 전 콜 배정 규칙 (순수 함수, 단위 테스트: callRules.test.ts)
//
// - 출발 20분 전까지 기사님이 없으면 "급한 콜"을 띄운다 → 조건에 맞는 기사님(운행 지역·좌석·다른 운행과 안 겹침) 화면에 🚨 표시,
//   먼저 수락한 기사님이 맡는다 (수락은 4번 파트의 기존 참여 API 그대로)
// - 조건에 맞는 기사님이 0명이거나, 출발 10분 전까지 아무도 수락하지 않으면 승객에게 "배정 가능한 기사님이 없어요" 안내
//   → 참여자 누구나 출발 시간을 바꾸거나 방을 취소할 수 있다
import { CANCEL_LOCK_MIN, passengerSeats } from "./driver";
import { inServiceArea, type AreaRef } from "./driverAreas";

export const URGENT_CALL_MIN = 20;          // 출발 몇 분 전부터 급한 콜
export const NO_DRIVER_MIN = CANCEL_LOCK_MIN; // 출발 몇 분 전까지 아무도 안 받으면 "기사님 없음" (기사님 배정 취소가 막히는 시점과 같음)
export const RESCHEDULE_MIN_AHEAD = 30;     // 출발 시간을 바꿀 때 최소 지금부터 몇 분 뒤

export type CallState = "NONE" | "URGENT" | "NO_DRIVER";

export interface CallRoom {
  departAt: Date;
  hasDriver: boolean;
  completed: boolean;
  urgentCallAt: Date | null;
  noDriverAt: Date | null;
}

/** 지금 해야 할 일: 급한 콜 띄우기 / 기사님 없음 안내 / 없음 */
export function nextCallStep(room: CallRoom, now: Date): "OPEN_URGENT" | "NOTIFY_NO_DRIVER" | null {
  if (room.hasDriver || room.completed) return null;
  const left = room.departAt.getTime() - now.getTime();
  if (left <= 0) return null; // 출발 시간이 지나면 더 하지 않는다
  if (!room.urgentCallAt) return left <= URGENT_CALL_MIN * 60000 ? "OPEN_URGENT" : null;
  if (!room.noDriverAt && left <= NO_DRIVER_MIN * 60000) return "NOTIFY_NO_DRIVER";
  return null;
}

/** 승객·기사님 화면에 보여줄 상태 */
export function callState(room: CallRoom): CallState {
  if (room.hasDriver || room.completed) return "NONE";
  if (room.noDriverAt) return "NO_DRIVER";
  if (room.urgentCallAt) return "URGENT";
  return "NONE";
}

/** 두 운행 시간이 겹치는지 ([시작, 끝) 구간) */
export function overlaps(a: { start: Date; end: Date }, b: { start: Date; end: Date }): boolean {
  return a.start.getTime() < b.end.getTime() && b.start.getTime() < a.end.getTime();
}

export interface CallDriver {
  seatCount: number | null;
  serviceCity: string | null;
  serviceDistrict: string | null;
  busy: { start: Date; end: Date }[]; // 이미 맡은(끝나지 않은) 운행 시간
}

/** 이 기사님이 급한 콜을 받을 수 있는지 (운행 지역·좌석·다른 운행과 안 겹침) */
export function canTakeCall(
  driver: CallDriver,
  room: { area: AreaRef | null; occupied: number; window: { start: Date; end: Date } },
): boolean {
  if (!inServiceArea(room.area, driver.serviceCity, driver.serviceDistrict)) return false;
  const seats = passengerSeats(driver.seatCount);
  if (seats !== null && room.occupied > seats) return false;
  return !driver.busy.some((b) => overlaps(b, room.window));
}

export type RescheduleCheck = { ok: true } | { ok: false; error: string };

export function checkReschedule(next: Date, now: Date): RescheduleCheck {
  if (Number.isNaN(next.getTime())) return { ok: false, error: "출발 시간을 선택해 주세요." };
  if (next.getTime() < now.getTime() + RESCHEDULE_MIN_AHEAD * 60000) {
    return { ok: false, error: `출발 시간은 지금부터 ${RESCHEDULE_MIN_AHEAD}분 뒤 이후로 골라 주세요.` };
  }
  if (next.getTime() > now.getTime() + 30 * 24 * 60 * 60000) return { ok: false, error: "30일 이내 일정만 등록할 수 있어요." };
  return { ok: true };
}

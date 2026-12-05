import { describe, expect, it } from "vitest";
import { callState, canTakeCall, checkReschedule, nextCallStep, overlaps, type CallRoom } from "./callRules";

const now = new Date("2026-12-04T10:00:00Z");
const inMin = (m: number) => new Date(now.getTime() + m * 60000);
const room = (o: Partial<CallRoom> = {}): CallRoom => ({
  departAt: inMin(15),
  hasDriver: false,
  completed: false,
  urgentCallAt: null,
  noDriverAt: null,
  ...o,
});

describe("출발 20분 전 콜 배정", () => {
  it("20분 넘게 남았으면 아무것도 안 한다", () => {
    expect(nextCallStep(room({ departAt: inMin(21) }), now)).toBeNull();
  });
  it("20분 전부터 기사님이 없으면 급한 콜을 띄운다", () => {
    expect(nextCallStep(room({ departAt: inMin(20) }), now)).toBe("OPEN_URGENT");
    expect(nextCallStep(room({ departAt: inMin(5) }), now)).toBe("OPEN_URGENT");
  });
  it("기사님이 있거나 운행이 끝났거나 출발 시간이 지났으면 아무것도 안 한다", () => {
    expect(nextCallStep(room({ hasDriver: true }), now)).toBeNull();
    expect(nextCallStep(room({ completed: true }), now)).toBeNull();
    expect(nextCallStep(room({ departAt: inMin(-1) }), now)).toBeNull();
  });
  it("급한 콜을 띄웠는데 출발 10분 전까지 아무도 안 받으면 '기사님 없음' 안내", () => {
    const opened = { urgentCallAt: inMin(-5) };
    expect(nextCallStep(room({ ...opened, departAt: inMin(11) }), now)).toBeNull();
    expect(nextCallStep(room({ ...opened, departAt: inMin(10) }), now)).toBe("NOTIFY_NO_DRIVER");
    expect(nextCallStep(room({ ...opened, departAt: inMin(10), noDriverAt: inMin(-1) }), now)).toBeNull(); // 한 번만
  });
  it("화면 상태", () => {
    expect(callState(room())).toBe("NONE");
    expect(callState(room({ urgentCallAt: now }))).toBe("URGENT");
    expect(callState(room({ urgentCallAt: now, noDriverAt: now }))).toBe("NO_DRIVER");
    expect(callState(room({ urgentCallAt: now, noDriverAt: now, hasDriver: true }))).toBe("NONE"); // 그사이 기사님이 수락
  });
});

describe("급한 콜을 받을 수 있는 기사님", () => {
  const jeju = { countryId: "kr", cityId: "jeju", districtId: "jeju-si" };
  const call = { area: jeju, occupied: 4, window: { start: inMin(15), end: inMin(75) } };
  const driver = { seatCount: 7, serviceCity: null, serviceDistrict: null, busy: [] };

  it("운행 지역·좌석·시간이 모두 맞으면 받을 수 있다", () => {
    expect(canTakeCall(driver, call)).toBe(true);
  });
  it("운행 지역이 다르면 못 받는다", () => {
    expect(canTakeCall({ ...driver, serviceCity: "busan" }, call)).toBe(false);
  });
  it("좌석이 모자라면 못 받는다 (인승 − 운전석)", () => {
    expect(canTakeCall({ ...driver, seatCount: 4 }, call)).toBe(false); // 승객 3명까지
    expect(canTakeCall({ ...driver, seatCount: null }, call)).toBe(true); // 인승 미설정은 막지 않음
  });
  it("이미 맡은 운행과 시간이 겹치면 못 받는다", () => {
    expect(canTakeCall({ ...driver, busy: [{ start: inMin(60), end: inMin(120) }] }, call)).toBe(false);
    expect(canTakeCall({ ...driver, busy: [{ start: inMin(75), end: inMin(120) }] }, call)).toBe(true); // 끝나는 시각에 바로 시작은 OK
  });
  it("겹침 판정", () => {
    expect(overlaps({ start: inMin(0), end: inMin(10) }, { start: inMin(5), end: inMin(15) })).toBe(true);
    expect(overlaps({ start: inMin(0), end: inMin(10) }, { start: inMin(10), end: inMin(15) })).toBe(false);
  });
});

describe("출발 시간 변경", () => {
  it("지금부터 30분 뒤 이후, 30일 이내만", () => {
    expect(checkReschedule(inMin(29), now).ok).toBe(false);
    expect(checkReschedule(inMin(30), now).ok).toBe(true);
    expect(checkReschedule(inMin(31 * 24 * 60), now).ok).toBe(false);
    expect(checkReschedule(new Date("x"), now).ok).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import {
  averagePromise,
  canCancelAssignment,
  canComplete,
  checkCarNumber,
  checkLicense,
  checkSeatCount,
  driverEarnings,
  driverTitle,
  passengerSeats,
} from "./driver";
import { calculateFare } from "./fare";
import { getRegion } from "./regions";

describe("좌석·시간 규칙", () => {
  it("인승 → 승객 수", () => {
    expect(passengerSeats(11)).toBe(10);
    expect(passengerSeats(5)).toBe(4);
    expect(passengerSeats(null)).toBeNull();
  });
  it("배정 취소는 출발 10분 전까지", () => {
    const now = new Date("2026-12-01T10:00:00Z");
    expect(canCancelAssignment(new Date("2026-12-01T10:10:00Z"), now)).toBe(true);
    expect(canCancelAssignment(new Date("2026-12-01T10:09:59Z"), now)).toBe(false);
  });
  it("운행 완료는 출발 시간 이후에만", () => {
    const now = new Date("2026-12-01T10:00:00Z");
    expect(canComplete(new Date("2026-12-01T10:00:00Z"), now)).toBe(true);
    expect(canComplete(new Date("2026-12-01T09:30:00Z"), now)).toBe(true);
    expect(canComplete(new Date("2026-12-01T10:01:00Z"), now)).toBe(false);
  });
  it("기사님 호칭", () => {
    expect(driverTitle("최동수 기사님")).toBe("최동수 기사님");
    expect(driverTitle("홍길동")).toBe("홍길동 기사님");
  });
});

describe("driverEarnings", () => {
  it("실수령 = 원래 요금 × 1.3 − 수수료 10%, 일반 운행 대비 +17%", () => {
    const fare = calculateFare({ config: getRegion("jeju")!.fare, distanceKm: 32, totalPeople: 5, teamSize: 1 });
    const e = driverEarnings(fare, 60);
    expect(e.original).toBe(28800);
    expect(e.revenue).toBe(37440);
    expect(e.fee).toBe(3744);
    expect(e.net).toBe(33696);
    expect(e.extra).toBe(33696 - 28800);
    expect(e.extraRate).toBe(17);
    expect(e.perHour).toBe(33696);
  });
});

describe("averagePromise", () => {
  it("기록 있는 사람만 평균", () => {
    expect(averagePromise([{ rideCount: 10, onTimeCount: 10 }, { rideCount: 10, onTimeCount: 8 }, { rideCount: 0, onTimeCount: 0 }])).toBe(90);
    expect(averagePromise([{ rideCount: 0, onTimeCount: 0 }])).toBeNull();
  });
});

describe("가입 입력 검사", () => {
  it("자격증 번호", () => {
    expect(checkLicense("11-23-012345")).toBeNull();
    expect(checkLicense("1234")).not.toBeNull();
    expect(checkLicense("abc-12345678")).not.toBeNull();
  });
  it("차량번호", () => {
    expect(checkCarNumber("서울 12바 3456")).toBeNull();
    expect(checkCarNumber("123가 4567")).toBeNull();
    expect(checkCarNumber("12가3456")).toBeNull();
    expect(checkCarNumber("ABC 1234")).not.toBeNull();
  });
  it("인승", () => {
    expect(checkSeatCount(11)).toBeNull();
    expect(checkSeatCount(3)).not.toBeNull();
    expect(checkSeatCount(7.5)).not.toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { calculateFare, ceilTo, estimateRoadKm, formatMoney, haversineKm, originalFare, toKrw } from "./fare";
import { getRegion } from "./regions";

const jeju = getRegion("jeju")!.fare;
const osaka = getRegion("osaka")!.fare;
const danang = getRegion("danang")!.fare;

describe("originalFare (단독 운행 원래 요금)", () => {
  it("기본거리 이내면 기본요금", () => {
    expect(originalFare(jeju, 0)).toBe(4800);
    expect(originalFare(jeju, 2)).toBe(4800);
  });
  it("기본거리 초과분은 km당 요금이 붙는다", () => {
    expect(originalFare(jeju, 22)).toBe(4800 + 20 * 800);
  });
  it("거리가 음수이거나 숫자가 아니면 에러", () => {
    expect(() => originalFare(jeju, -1)).toThrow();
    expect(() => originalFare(jeju, NaN)).toThrow();
  });
});

describe("calculateFare", () => {
  it("기사님 수입 = 원래 요금 × 1.3", () => {
    const f = calculateFare({ config: jeju, distanceKm: 22, totalPeople: 5, teamSize: 2 });
    expect(f.original).toBe(20800);
    expect(f.driverRevenue).toBe(27040);
  });

  it("1인당 금액은 100원 단위 올림, 팀은 인원 수만큼 낸다", () => {
    const f = calculateFare({ config: jeju, distanceKm: 22, totalPeople: 5, teamSize: 2 });
    expect(f.perPerson).toBe(5500); // 27040 / 5 = 5408 → 5500
    expect(f.teamPay).toBe(11000);
    expect(f.savings).toBe(20800 - 11000);
  });

  it("나누어떨어지면 올림하지 않는다", () => {
    const f = calculateFare({ config: jeju, distanceKm: 8.5, totalPeople: 5, teamSize: 1 });
    expect(f.original).toBe(10000);
    expect(f.driverRevenue).toBe(13000);
    expect(f.perPerson).toBe(2600);
  });

  it("인원이 늘면 1인당 금액이 줄어든다 (실시간 재계산)", () => {
    const three = calculateFare({ config: jeju, distanceKm: 22, totalPeople: 3, teamSize: 1 });
    const seven = calculateFare({ config: jeju, distanceKm: 22, totalPeople: 7, teamSize: 1 });
    expect(seven.perPerson).toBeLessThan(three.perPerson);
    expect(seven.perPerson).toBe(3900); // 27040 / 7 = 3862.9 → 3900
  });

  it("모든 승객이 낸 금액 합계는 기사님 수입 이상", () => {
    for (let total = 1; total <= 7; total++) {
      const f = calculateFare({ config: jeju, distanceKm: 17.3, totalPeople: total, teamSize: 1 });
      expect(f.perPerson * total).toBeGreaterThanOrEqual(f.driverRevenue);
      expect(f.perPerson * total - f.driverRevenue).toBeLessThan(100 * total);
    }
  });

  it("혼자 타면 절약액이 음수(프로모션 30%만큼 더 냄)", () => {
    const f = calculateFare({ config: jeju, distanceKm: 22, totalPeople: 1, teamSize: 1 });
    expect(f.savings).toBeLessThan(0);
  });

  it("플랫폼 수수료 10%와 기사님 실수령액", () => {
    const f = calculateFare({ config: jeju, distanceKm: 22, totalPeople: 4, teamSize: 1 });
    expect(f.platformFee).toBe(2704);
    expect(f.driverNet).toBe(27040 - 2704);
  });

  it("해외 지역은 현지 통화로 계산하고 원화 환산을 함께 준다", () => {
    const f = calculateFare({ config: osaka, distanceKm: 1.3, totalPeople: 3, teamSize: 2 });
    expect(f.currency).toBe("JPY");
    expect(f.original).toBe(600);
    expect(f.driverRevenue).toBe(780);
    expect(f.perPerson).toBe(260);
    expect(f.teamPay).toBe(520);
    expect(f.krw.perPerson).toBe(2390); // 260 × 9.2 = 2392 → 10원 단위 반올림
  });

  it("베트남 동은 1,000동 단위로 올림", () => {
    const f = calculateFare({ config: danang, distanceKm: 10, totalPeople: 4, teamSize: 1 });
    expect(f.perPerson % 1000).toBe(0);
  });

  it("잘못된 인원은 에러", () => {
    expect(() => calculateFare({ config: jeju, distanceKm: 5, totalPeople: 0, teamSize: 1 })).toThrow();
    expect(() => calculateFare({ config: jeju, distanceKm: 5, totalPeople: 2, teamSize: 3 })).toThrow();
    expect(() => calculateFare({ config: jeju, distanceKm: 5, totalPeople: 2.5, teamSize: 1 })).toThrow();
  });
});

describe("보조 함수", () => {
  it("ceilTo는 부동소수 오차로 한 단위 더 올리지 않는다", () => {
    expect(ceilTo(2600.0000000001, 100)).toBe(2600);
    expect(ceilTo(2601, 100)).toBe(2700);
  });
  it("toKrw: 원화는 그대로", () => {
    expect(toKrw(12345, jeju)).toBe(12345);
  });
  it("haversine: 제주공항~성산일출봉 약 43km", () => {
    const d = haversineKm(33.507, 126.4927, 33.459, 126.9425);
    expect(d).toBeGreaterThan(40);
    expect(d).toBeLessThan(46);
    expect(estimateRoadKm(33.507, 126.4927, 33.459, 126.9425)).toBeCloseTo(d * 1.3, 0);
  });
  it("formatMoney", () => {
    expect(formatMoney(12300, "KRW")).toBe("12,300원");
    expect(formatMoney(2400, "JPY")).toBe("2,400엔");
  });
});

import { promiseRate } from "./trust";

describe("약속 지킴률", () => {
  it("탑승 기록이 없으면 null (첫 탑승)", () => expect(promiseRate({ rideCount: 0, onTimeCount: 0 })).toBeNull());
  it("내림으로 계산해 한 번이라도 늦으면 100%가 아니다", () => {
    expect(promiseRate({ rideCount: 51, onTimeCount: 50 })).toBe(98);
    expect(promiseRate({ rideCount: 200, onTimeCount: 199 })).toBe(99);
    expect(promiseRate({ rideCount: 30, onTimeCount: 30 })).toBe(100);
  });
});

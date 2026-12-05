import { describe, expect, it } from "vitest";
import { calculateFare, ceilTo, estimateRoadKm, fareMultiplier, formatMoney, formatRate, haversineKm, originalFare, splitFare, toKrw } from "./fare";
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

// 팀이 정한 검증용 정답표 (F = 10,000원, 표의 숫자는 원 단위 반올림)
// [팀 구성, 총 결제액, 팀당, 인당(팀 순서), 할인율 %]
const TABLE: [number[], number, number, number[], number][] = [
  [[1, 1], 17500, 8750, [8750, 8750], 12.5],
  [[1, 2], 17000, 8500, [8500, 4250], 15],
  [[1, 1, 1], 19500, 6500, [6500, 6500, 6500], 35],
  [[1, 3], 16500, 8250, [8250, 2750], 17.5],
  [[2, 2], 16500, 8250, [4125, 4125], 17.5],
  [[1, 1, 2], 19000, 6333, [6333, 6333, 3167], 36.7],
  [[1, 1, 1, 1], 21500, 5375, [5375, 5375, 5375, 5375], 46.25],
  [[1, 4], 16000, 8000, [8000, 2000], 20],
  [[2, 3], 16000, 8000, [4000, 2667], 20],
  [[1, 1, 3], 18500, 6167, [6167, 6167, 2056], 38.3],
  [[1, 2, 2], 18500, 6167, [6167, 3083, 3083], 38.3],
  [[1, 1, 1, 2], 21000, 5250, [5250, 5250, 5250, 2625], 47.5],
  [[1, 1, 1, 1, 1], 23500, 4700, [4700, 4700, 4700, 4700, 4700], 53],
];

describe("splitFare — 팀 정답표 (F = 10,000원)", () => {
  it.each(TABLE)("%j → 총 %i, 팀당 %i", (teams, total, teamShare, perPerson, discountPct) => {
    const r = splitFare(10000, teams);
    expect(Math.round(r.total)).toBe(total);
    expect(Math.round(r.teamShare)).toBe(teamShare);
    expect(r.perPerson.map(Math.round)).toEqual(perPerson);
    expect(r.discountRate * 100).toBeCloseTo(discountPct, 1);
  });

  it("팀이 1개뿐이면 할인 없이 F 그대로 (인원과 상관없이)", () => {
    for (const size of [1, 2, 5]) {
      const r = splitFare(10000, [size]);
      expect(r.total).toBe(10000);
      expect(r.teamShare).toBe(10000);
      expect(r.discountRate).toBe(0);
      expect(r.perPerson[0]).toBe(10000 / size);
    }
  });

  it("팀 인원과 상관없이 모든 팀이 같은 금액을 낸다", () => {
    const r = splitFare(10000, [1, 2, 2]);
    expect(r.perPerson[0] * 1).toBeCloseTo(r.perPerson[1] * 2);
    expect(r.perPerson[1] * 2).toBeCloseTo(r.teamShare);
  });

  it("공식: F × (1.35 + 0.25k − 0.05n)", () => {
    expect(fareMultiplier(3, 4)).toBeCloseTo(1.35 + 0.75 - 0.2);
    expect(fareMultiplier(1, 3)).toBe(1);
  });

  it("팀이 없거나 인원이 잘못되면 에러", () => {
    expect(() => splitFare(10000, [])).toThrow();
    expect(() => splitFare(10000, [0, 1])).toThrow();
    expect(() => splitFare(10000, [1.5, 1])).toThrow();
  });
});

describe("calculateFare (실제 결제 금액)", () => {
  // 제주 8.5km = 원래 요금 10,000원
  it("원래 요금 F는 그대로, 기사님 수입 = 총 결제액", () => {
    const f = calculateFare({ config: jeju, distanceKm: 8.5, teams: [1, 1, 2], teamIndex: 0 });
    expect(f.original).toBe(10000);
    expect(f.total).toBe(19000);
    expect(f.driverRevenue).toBe(19000);
    expect(f.teamCount).toBe(3);
    expect(f.totalPeople).toBe(4);
    expect(f.teamShare).toBe(6333);
  });

  it("인당 결제액은 100원 단위 올림, 우리 팀 결제액 = 인당 × 팀 인원", () => {
    const one = calculateFare({ config: jeju, distanceKm: 8.5, teams: [1, 1, 2], teamIndex: 0 });
    expect(one.perPerson).toBe(6400); // 6,333 → 6,400
    expect(one.teamPay).toBe(6400);
    const two = calculateFare({ config: jeju, distanceKm: 8.5, teams: [1, 1, 2], teamIndex: 2 });
    expect(two.teamSize).toBe(2);
    expect(two.perPerson).toBe(3200); // 3,167 → 3,200
    expect(two.teamPay).toBe(6400);
    expect(two.savings).toBe(10000 - 6400);
  });

  it("나누어떨어지면 올림하지 않는다", () => {
    const f = calculateFare({ config: jeju, distanceKm: 8.5, teams: [1, 1, 1, 1, 1], teamIndex: 4 });
    expect(f.perPerson).toBe(4700);
  });

  it("할인율은 팀 기준 (1 − 팀당 ÷ F)", () => {
    const f = calculateFare({ config: jeju, distanceKm: 8.5, teams: [1, 1, 1, 1], teamIndex: 1 });
    expect(f.discountRate).toBeCloseTo(0.4625);
    expect(formatRate(f.discountRate)).toBe("46.3%");
    expect(formatRate(0.15)).toBe("15%");
  });

  it("팀이 들어오면 팀당 금액이 줄어든다 (실시간 재계산)", () => {
    const two = calculateFare({ config: jeju, distanceKm: 22, teams: [1, 1], teamIndex: 0 });
    const four = calculateFare({ config: jeju, distanceKm: 22, teams: [1, 1, 1, 1], teamIndex: 0 });
    expect(four.teamPay).toBeLessThan(two.teamPay);
  });

  it("모든 팀이 낸 금액 합계는 총 결제액 이상이고, 올림 때문에 생기는 차이는 작다", () => {
    for (const teams of TABLE.map((t) => t[0])) {
      const paid = teams.reduce((sum, _, i) => sum + calculateFare({ config: jeju, distanceKm: 17.3, teams, teamIndex: i }).teamPay, 0);
      const f = calculateFare({ config: jeju, distanceKm: 17.3, teams, teamIndex: 0 });
      expect(paid).toBeGreaterThanOrEqual(f.total);
      expect(paid - f.total).toBeLessThan(100 * f.totalPeople);
    }
  });

  it("혼자(한 팀만) 타면 할인 없음", () => {
    const f = calculateFare({ config: jeju, distanceKm: 22, teams: [3], teamIndex: 0 });
    expect(f.total).toBe(f.original);
    expect(f.discountRate).toBe(0);
  });

  it("플랫폼 수수료 10%와 기사님 실수령액", () => {
    const f = calculateFare({ config: jeju, distanceKm: 8.5, teams: [1, 1], teamIndex: 0 });
    expect(f.platformFee).toBe(1750);
    expect(f.driverNet).toBe(17500 - 1750);
  });

  it("해외 지역은 현지 통화로 계산하고 원화 환산을 함께 준다", () => {
    const f = calculateFare({ config: osaka, distanceKm: 1.3, teams: [2, 1], teamIndex: 0 });
    expect(f.currency).toBe("JPY");
    expect(f.original).toBe(600);
    expect(f.total).toBe(1020); // 600 × (1.35 + 0.5 − 0.15) = 1,020
    expect(f.teamShare).toBe(510);
    expect(f.perPerson).toBe(260); // 255 → 10엔 단위 올림
    expect(f.teamPay).toBe(520);
    expect(f.krw.perPerson).toBe(2390); // 260 × 9.2 = 2392 → 10원 단위 반올림
  });

  it("베트남 동은 1,000동 단위로 올림", () => {
    const f = calculateFare({ config: danang, distanceKm: 10, teams: [1, 3], teamIndex: 1 });
    expect(f.perPerson % 1000).toBe(0);
  });

  it("우리 팀 순서가 잘못되면 에러", () => {
    expect(() => calculateFare({ config: jeju, distanceKm: 5, teams: [1, 2], teamIndex: 2 })).toThrow();
    expect(() => calculateFare({ config: jeju, distanceKm: 5, teams: [1, 2], teamIndex: -1 })).toThrow();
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

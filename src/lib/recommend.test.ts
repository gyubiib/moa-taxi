import { describe, expect, it } from "vitest";
import { rankScore } from "./recommend";

describe("자동매칭 추천 순서", () => {
  it("출발 시간과 장소가 가까운 방이 앞에 온다", () => {
    const close = rankScore({ originKm: 0.2, destKm: 0.3, diffMin: 5 }, 3, 7);
    const far = rankScore({ originKm: 2.5, destKm: 2.0, diffMin: 25 }, 3, 7);
    expect(close).toBeLessThan(far);
  });
  it("조건이 같으면 사람이 많이 모인(1인당 금액이 싼) 방이 앞에 온다", () => {
    const m = { originKm: 1, destKm: 1, diffMin: 10 };
    expect(rankScore(m, 5, 7)).toBeLessThan(rankScore(m, 1, 7));
  });
  it("일찍 출발하는 방과 늦게 출발하는 방은 시간 차이만큼 똑같이 본다", () => {
    expect(rankScore({ originKm: 0, destKm: 0, diffMin: -10 }, 2, 7)).toBe(rankScore({ originKm: 0, destKm: 0, diffMin: 10 }, 2, 7));
  });
});

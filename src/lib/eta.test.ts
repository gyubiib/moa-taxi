import { describe, expect, it } from "vitest";
import { estimateArrival, formatDuration, localHour, trafficLevel } from "./eta";

describe("trafficLevel", () => {
  it("출퇴근 시간은 혼잡", () => {
    expect(trafficLevel(8)).toBe("rush");
    expect(trafficLevel(18)).toBe("rush");
  });
  it("낮·밤·심야", () => {
    expect(trafficLevel(13)).toBe("day");
    expect(trafficLevel(21)).toBe("evening");
    expect(trafficLevel(2)).toBe("night");
  });
});

describe("localHour", () => {
  it("지역 시간대 기준으로 시를 구한다", () => {
    const d = new Date("2026-12-01T00:00:00Z");
    expect(localHour(d, "Asia/Seoul")).toBe(9);
    expect(localHour(d, "Asia/Bangkok")).toBe(7);
  });
});

describe("estimateArrival", () => {
  it("심야(서울 02시) 25km → 50km/h로 30분 + 승하차 5분", () => {
    const depart = new Date("2026-12-01T02:00:00+09:00");
    const r = estimateArrival(depart, 25, "jeju");
    expect(r.durationMin).toBe(35);
    expect(r.level).toBe("night");
    expect(r.arriveAt.getTime()).toBe(depart.getTime() + 35 * 60000);
  });

  it("같은 거리라도 출근 시간에는 더 오래 걸린다", () => {
    const rush = estimateArrival(new Date("2026-12-01T08:00:00+09:00"), 20, "busan");
    const day = estimateArrival(new Date("2026-12-01T13:00:00+09:00"), 20, "busan");
    expect(rush.durationMin).toBeGreaterThan(day.durationMin);
    expect(rush.level).toBe("rush");
  });

  it("달리는 도중 혼잡 시간이 시작되면 그만큼 느려진다", () => {
    // 06:50 출발, 처음 10분은 심야 속도, 07:00부터 혼잡 속도
    const r = estimateArrival(new Date("2026-12-01T06:50:00+09:00"), 30, "jeju");
    const allNight = 30 / 50 * 60 + 5;
    const allRush = 30 / 22 * 60 + 5;
    expect(r.durationMin).toBeGreaterThan(allNight);
    expect(r.durationMin).toBeLessThan(allRush);
  });

  it("거리가 0이면 승하차 시간만", () => {
    expect(estimateArrival(new Date(), 0, "jeju").durationMin).toBe(5);
  });

  it("잘못된 거리는 에러", () => {
    expect(() => estimateArrival(new Date(), -1, "jeju")).toThrow();
  });
});

describe("formatDuration", () => {
  it("분/시간 표시", () => {
    expect(formatDuration(40)).toBe("40분");
    expect(formatDuration(60)).toBe("1시간");
    expect(formatDuration(75)).toBe("1시간 15분");
  });
});

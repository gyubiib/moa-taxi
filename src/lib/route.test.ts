import { describe, expect, it } from "vitest";
import { hasWaypoints, planStops, straightKm, type TeamTrip } from "./route";

const airport = { name: "제주국제공항", lat: 33.507, lng: 126.4927 };
const cityHall = { name: "제주시청", lat: 33.4996, lng: 126.5312 };
const seongsan = { name: "성산일출봉", lat: 33.459, lng: 126.9425 };
const seopji = { name: "섭지코지", lat: 33.424, lng: 126.931 };
const hamdeok = { name: "함덕해수욕장", lat: 33.5432, lng: 126.6697 }; // 공항과 성산 사이

describe("경유지 순서", () => {
  it("모든 팀이 같은 출발지·도착지면 지점 두 개로 합쳐진다", () => {
    const stops = planStops([
      { teamName: "A", origin: airport, dest: seongsan },
      { teamName: "B", origin: { ...airport, name: "공항 2번 게이트" }, dest: seongsan },
    ]);
    expect(stops).toHaveLength(2);
    expect(stops[0]).toMatchObject({ kind: "pickup", order: 1, teams: ["A", "B"] });
    expect(stops[1]).toMatchObject({ kind: "dropoff", order: 2 });
    expect(hasWaypoints(stops)).toBe(false);
  });

  it("승차를 모두 마친 뒤 하차하고, 가는 길에 있는 지점을 먼저 들른다", () => {
    const teams: TeamTrip[] = [
      { teamName: "A", origin: airport, dest: seongsan },
      { teamName: "B", origin: cityHall, dest: seopji },
      { teamName: "C", origin: airport, dest: hamdeok },
    ];
    const stops = planStops(teams);
    expect(stops.map((s) => s.kind)).toEqual(["pickup", "pickup", "dropoff", "dropoff", "dropoff"]);
    // 공항 → 시청(동쪽) 순서로 태우고, 가는 길에 있는 함덕부터 내린다 (함덕에선 성산이 섭지코지보다 조금 더 가깝다)
    expect(stops.map((s) => s.name)).toEqual(["제주국제공항", "제주시청", "함덕해수욕장", "성산일출봉", "섭지코지"]);
    expect(stops.map((s) => s.order)).toEqual([1, 2, 3, 4, 5]);
    expect(hasWaypoints(stops)).toBe(true);
  });

  it("고른 순서가 모든 가능한 순서 중 가장 짧다", () => {
    const teams: TeamTrip[] = [
      { teamName: "A", origin: cityHall, dest: seongsan },
      { teamName: "B", origin: airport, dest: seopji },
      { teamName: "C", origin: airport, dest: hamdeok },
    ];
    const best = straightKm(planStops(teams));
    const worse = straightKm([airport, cityHall, seongsan, hamdeok, seopji]);
    expect(best).toBeLessThan(worse);
  });

  it("팀이 없으면 빈 목록", () => {
    expect(planStops([])).toEqual([]);
  });
});

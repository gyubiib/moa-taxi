import { describe, expect, it } from "vitest";
import { isMatch, type RoomLike, type TripQuery } from "./match";

const base = new Date("2026-12-01T10:00:00Z");
const room: RoomLike = {
  regionId: "jeju",
  originLat: 33.507,
  originLng: 126.4927,
  destLat: 33.459,
  destLng: 126.9425,
  departAt: base,
  capacity: 7,
  status: "RECRUITING",
  occupied: 3,
};
const q: TripQuery = {
  regionId: "jeju",
  originLat: 33.508,
  originLng: 126.493,
  destLat: 33.46,
  destLng: 126.94,
  departAt: new Date(base.getTime() + 20 * 60000),
  teamSize: 2,
};

describe("isMatch", () => {
  it("조건이 맞으면 true", () => expect(isMatch(room, q)).toBe(true));
  it("지역이 다르면 false", () => expect(isMatch(room, { ...q, regionId: "busan" })).toBe(false));
  it("30분 넘게 차이나면 false", () =>
    expect(isMatch(room, { ...q, departAt: new Date(base.getTime() + 31 * 60000) })).toBe(false));
  it("자리가 모자라면 false", () => expect(isMatch(room, { ...q, teamSize: 5 })).toBe(false));
  it("모집 완료된 방은 false", () => expect(isMatch({ ...room, status: "CLOSED" }, q)).toBe(false));
  it("출발지가 3km 넘게 떨어지면 false", () => expect(isMatch(room, { ...q, originLat: 33.56 })).toBe(false));
});

import { describe, expect, it } from "vitest";
import { calculateFare } from "./fare";
import { getRegion } from "./regions";
import { activeFilterCount, DEFAULT_CUSTOM_FILTER, filterCustom, filterNear, matchesRule, type BrowseRoomDto } from "./roomList";

const jeju = getRegion("jeju")!;

function room(over: Partial<BrowseRoomDto> & { id: string }): BrowseRoomDto {
  return {
    regionId: "jeju",
    regionName: "제주",
    overseas: false,
    originName: "제주국제공항",
    originLat: 33.507,
    originLng: 126.4927,
    destName: "성산일출봉",
    destLat: 33.459,
    destLng: 126.9425,
    distanceKm: 55,
    departAt: "2026-12-01T05:00:00.000Z", // 서울 14시
    capacity: 5,
    occupied: 2,
    status: "RECRUITING",
    hasDriver: false,
    hostName: "방장",
    hostTrust: { rideCount: 10, onTimeCount: 10 },
    memberCount: 1,
    fare: calculateFare({ config: jeju.fare, distanceKm: 55, teams: [2, 2], teamIndex: 1 }),
    genderRule: "ANY",
    luggage: { luggageLarge: 0, luggageSmall: 0 },
    description: null,
    stops: [],
    isMember: false,
    teamSize: 2,
    joinBlock: null,
    ...over,
  };
}

const me = { originLat: 33.507, originLng: 126.4927, destLat: 33.459, destLng: 126.9425 };

describe("filterNear", () => {
  it("거리 안의 방만, 가까운 순으로", () => {
    const rooms = [
      room({ id: "far", originLat: 33.53, originLng: 126.53 }), // 출발지 약 4.4km
      room({ id: "same" }),
      room({ id: "near", originLat: 33.515, originLng: 126.5 }), // 약 1.1km
    ];
    const r3 = filterNear(rooms, me, { originKm: 3, destKm: 3 }).map((r) => r.room.id);
    expect(r3).toEqual(["same", "near"]);
    const r5 = filterNear(rooms, me, { originKm: 5, destKm: 3 }).map((r) => r.room.id);
    expect(r5).toEqual(["same", "near", "far"]);
  });

  it("도착지 거리도 따로 본다", () => {
    const rooms = [room({ id: "x", destLat: 33.25, destLng: 126.412 })];
    expect(filterNear(rooms, me, { originKm: 20, destKm: 20 })).toHaveLength(0);
  });
});

describe("filterCustom", () => {
  const hourSeoul = (iso: string) => (new Date(iso).getUTCHours() + 9) % 24;

  it("기본 필터: 모집 중이고 우리 팀 자리가 있는 방 (이미 참여한 방은 자리와 상관없이 보인다)", () => {
    const rooms = [
      room({ id: "ok" }),
      room({ id: "closed", status: "CLOSED" }),
      room({ id: "full", occupied: 4 }), // 4 + 우리 팀 2 > 5자리
      room({ id: "mine-full", occupied: 5, isMember: true }),
    ];
    expect(filterCustom(rooms, DEFAULT_CUSTOM_FILTER, hourSeoul).map((r) => r.id)).toEqual(["ok", "mine-full"]);
  });

  it("인원·장소·시간대·요금·방장 필터", () => {
    const rooms = [
      room({ id: "a", occupied: 1 }),
      room({ id: "b", occupied: 3 }), // 3 + 우리 팀 2 = 5자리
      room({ id: "c", destName: "중문 관광단지" }),
      room({ id: "d", departAt: "2026-12-01T22:00:00.000Z" }), // 서울 07시
      room({ id: "e", hostTrust: { rideCount: 10, onTimeCount: 8 } }),
      room({ id: "f", hostTrust: { rideCount: 0, onTimeCount: 0 } }),
    ];
    const f = (o: Partial<typeof DEFAULT_CUSTOM_FILTER>) => filterCustom(rooms, { ...DEFAULT_CUSTOM_FILTER, ...o }, hourSeoul).map((r) => r.id);
    expect(f({ maxOccupied: 1 })).toEqual(["a"]);
    expect(f({ destKeyword: "중문관광" })).toEqual(["c"]);
    expect(f({ originKeyword: "공항", destKeyword: "성산" })).toEqual(["a", "b", "d", "e", "f"]);
    expect(f({ timeSlots: ["morning"] })).toEqual(["d"]);
    expect(f({ timeSlots: ["afternoon"] })).toEqual(["a", "b", "c", "e", "f"]);
    expect(f({ trustedHostOnly: true })).toEqual(["a", "b", "c", "d"]);
    const pay = rooms[0].fare.teamPay;
    expect(f({ maxTeamPay: pay - 1 })).toEqual([]);
    expect(f({ maxTeamPay: pay })).toHaveLength(6);
  });

  it("바꾼 필터 개수", () => {
    expect(activeFilterCount(DEFAULT_CUSTOM_FILTER)).toBe(0);
    expect(activeFilterCount({ ...DEFAULT_CUSTOM_FILTER, originKeyword: "공항", maxOccupied: 3 })).toBe(2);
  });
});

describe("matchesRule (선호 합승 필터)", () => {
  it("전체는 모두, 나머지는 같은 조건만", () => {
    const rooms = [room({ id: "any" }), room({ id: "m", genderRule: "MALE_ONLY" }), room({ id: "f", genderRule: "FEMALE_ONLY" })];
    expect(rooms.filter((r) => matchesRule(r.genderRule, "ALL")).map((r) => r.id)).toEqual(["any", "m", "f"]);
    expect(rooms.filter((r) => matchesRule(r.genderRule, "FEMALE_ONLY")).map((r) => r.id)).toEqual(["f"]);
    expect(rooms.filter((r) => matchesRule(r.genderRule, "ANY")).map((r) => r.id)).toEqual(["any"]);
  });
});

import { describe, expect, it } from "vitest";
import { checkCompanion, luggageText, prefAllowedFor, roomGenderRule, sumLuggage, type TeamGender } from "./companion";

const team = (maleCount: number, femaleCount: number, genderPref: TeamGender["genderPref"] = "ANY"): TeamGender => ({
  maleCount,
  femaleCount,
  genderPref,
});

describe("선호 합승 고르기", () => {
  it("여성이 있는 팀은 남자만, 남성이 있는 팀은 여자만을 고를 수 없다", () => {
    expect(prefAllowedFor("MALE_ONLY", team(2, 0))).toBe(true);
    expect(prefAllowedFor("MALE_ONLY", team(1, 1))).toBe(false);
    expect(prefAllowedFor("FEMALE_ONLY", team(0, 3))).toBe(true);
    expect(prefAllowedFor("FEMALE_ONLY", team(1, 0))).toBe(false);
    expect(prefAllowedFor("ANY", team(1, 1))).toBe(true);
  });
  it("성별을 입력하지 않은 팀은 남자만·여자만을 고를 수 없다", () => {
    expect(prefAllowedFor("MALE_ONLY", team(0, 0))).toBe(false);
    expect(prefAllowedFor("FEMALE_ONLY", team(0, 0))).toBe(false);
  });
});

describe("함께 탈 수 있는지 (양쪽 선호를 모두 지킨다)", () => {
  it("모두 남녀 같이면 누구나 탈 수 있다", () => {
    expect(checkCompanion([team(1, 1), team(0, 2)], team(3, 0)).ok).toBe(true);
    expect(checkCompanion([team(1, 1)], team(0, 0)).ok).toBe(true);
  });
  it("여자만 방에는 여성 팀만 들어갈 수 있다", () => {
    const room = [team(0, 3, "FEMALE_ONLY")];
    expect(checkCompanion(room, team(0, 2)).ok).toBe(true);
    expect(checkCompanion(room, team(1, 1)).ok).toBe(false);
    expect(checkCompanion(room, team(1, 0)).ok).toBe(false);
  });
  it("성별을 모르는 팀은 남자만·여자만 방에 들어갈 수 없고, 안내 문구가 나온다", () => {
    const r = checkCompanion([team(2, 0, "MALE_ONLY")], team(0, 0));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain("남·여 인원을 입력");
  });
  it("내가 남자만을 골랐으면 여성이나 성별 미입력 동승자가 있는 방에는 못 들어간다", () => {
    expect(checkCompanion([team(1, 0)], team(2, 0, "MALE_ONLY")).ok).toBe(true);
    expect(checkCompanion([team(1, 1)], team(2, 0, "MALE_ONLY")).ok).toBe(false);
    expect(checkCompanion([team(0, 0)], team(2, 0, "MALE_ONLY")).ok).toBe(false);
  });
  it("빈 방에는 누구나 들어갈 수 있다", () => {
    expect(checkCompanion([], team(0, 1, "FEMALE_ONLY")).ok).toBe(true);
  });
});

describe("방 성별 조건과 짐", () => {
  it("탑승자 중 가장 엄격한 선호가 방 조건이 된다", () => {
    expect(roomGenderRule([{ genderPref: "ANY" }, { genderPref: "FEMALE_ONLY" }])).toBe("FEMALE_ONLY");
    expect(roomGenderRule([{ genderPref: "ANY" }])).toBe("ANY");
    expect(roomGenderRule([])).toBe("ANY");
  });
  it("짐 합계와 표시", () => {
    const total = sumLuggage([
      { luggageLarge: 2, luggageSmall: 0 },
      { luggageLarge: 1, luggageSmall: 3 },
    ]);
    expect(total).toEqual({ luggageLarge: 3, luggageSmall: 3 });
    expect(luggageText(total)).toBe("큰 캐리어 3 · 작은 짐 3");
    expect(luggageText({ luggageLarge: 0, luggageSmall: 0 })).toBe("짐 없음");
  });
});

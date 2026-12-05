// 동승 조건: 팀 성별 구성·선호 합승(남자만/여자만/남녀 같이)·짐 (순수 함수, 단위 테스트: companion.test.ts)
//
// 규칙 (양쪽 선호를 모두 지킨다)
// - "남자만" = 차에 탄 사람이 모두 남자여야 함, "여자만" = 모두 여자여야 함, "남녀 같이" = 상관없음
// - 새 팀이 들어오려면 ① 새 팀의 선호를 기존 탑승자 전원이 만족하고 ② 기존 팀들의 선호를 새 팀이 만족해야 한다
// - 성별을 입력하지 않은 팀(남+여=0, 예: 2번 방 목록에서 인원만 보내고 참여)은 "모름" → 남자만·여자만 조건을 만족하지 못한다

export type GenderPref = "ANY" | "MALE_ONLY" | "FEMALE_ONLY";

export const GENDER_PREFS: { id: GenderPref; label: string; short: string; icon: string }[] = [
  { id: "ANY", label: "남녀 같이", short: "남녀 같이", icon: "👫" },
  { id: "MALE_ONLY", label: "남자만", short: "남자만", icon: "🙋‍♂️" },
  { id: "FEMALE_ONLY", label: "여자만", short: "여자만", icon: "🙋‍♀️" },
];

export function isGenderPref(v: unknown): v is GenderPref {
  return v === "ANY" || v === "MALE_ONLY" || v === "FEMALE_ONLY";
}

export function genderPrefLabel(p: GenderPref): string {
  return GENDER_PREFS.find((x) => x.id === p)?.label ?? "남녀 같이";
}

export interface TeamGender {
  maleCount: number;
  femaleCount: number;
  genderPref: GenderPref;
}

/** 성별을 입력한 팀인지 (남+여 ≥ 1) */
export function genderKnown(t: Pick<TeamGender, "maleCount" | "femaleCount">): boolean {
  return t.maleCount + t.femaleCount > 0;
}

/** 이 팀 구성으로 고를 수 있는 선호인지 (예: 여성이 있는 팀은 "남자만" 불가) */
export function prefAllowedFor(pref: GenderPref, t: Pick<TeamGender, "maleCount" | "femaleCount">): boolean {
  if (pref === "MALE_ONLY") return t.femaleCount === 0 && t.maleCount > 0;
  if (pref === "FEMALE_ONLY") return t.maleCount === 0 && t.femaleCount > 0;
  return true;
}

/** pref 를 가진 팀 입장에서 상대 팀 구성이 괜찮은지 */
function satisfies(pref: GenderPref, other: Pick<TeamGender, "maleCount" | "femaleCount">): boolean {
  if (pref === "ANY") return true;
  if (!genderKnown(other)) return false;
  return pref === "MALE_ONLY" ? other.femaleCount === 0 : other.maleCount === 0;
}

export type CompatResult = { ok: true } | { ok: false; reason: string };

/** 기존 팀들(members)이 있는 방에 새 팀(team)이 함께 탈 수 있는지 */
export function checkCompanion(members: TeamGender[], team: TeamGender): CompatResult {
  for (const m of members) {
    if (!satisfies(team.genderPref, m)) {
      return {
        ok: false,
        reason: genderKnown(m)
          ? `'${genderPrefLabel(team.genderPref)}'을 골랐는데 이 방에는 조건에 맞지 않는 동승자가 있어요.`
          : `'${genderPrefLabel(team.genderPref)}'을 골랐는데 이 방에는 성별을 알 수 없는 동승자가 있어요.`,
      };
    }
    if (!satisfies(m.genderPref, team)) {
      return {
        ok: false,
        reason: genderKnown(team)
          ? `이 방은 '${genderPrefLabel(m.genderPref)}' 방이에요.`
          : `이 방은 '${genderPrefLabel(m.genderPref)}' 방이에요. 메인에서 남·여 인원을 입력한 뒤 참여해 주세요.`,
      };
    }
  }
  return { ok: true };
}

/** 방 전체에 적용되는 성별 조건 (탑승자 중 가장 엄격한 선호) */
export function roomGenderRule(members: Pick<TeamGender, "genderPref">[]): GenderPref {
  if (members.some((m) => m.genderPref === "MALE_ONLY")) return "MALE_ONLY";
  if (members.some((m) => m.genderPref === "FEMALE_ONLY")) return "FEMALE_ONLY";
  return "ANY";
}

export interface Luggage {
  luggageLarge: number;
  luggageSmall: number;
}

export const LUGGAGE_MAX = 10;

export function luggageText(l: Luggage): string {
  if (l.luggageLarge + l.luggageSmall === 0) return "짐 없음";
  const parts = [];
  if (l.luggageLarge > 0) parts.push(`큰 캐리어 ${l.luggageLarge}`);
  if (l.luggageSmall > 0) parts.push(`작은 짐 ${l.luggageSmall}`);
  return parts.join(" · ");
}

export function sumLuggage(list: Luggage[]): Luggage {
  return list.reduce((s, l) => ({ luggageLarge: s.luggageLarge + l.luggageLarge, luggageSmall: s.luggageSmall + l.luggageSmall }), {
    luggageLarge: 0,
    luggageSmall: 0,
  });
}

/** 요청 본문의 0~max 정수 (없거나 잘못되면 0) */
export function intIn(v: unknown, max: number): number {
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 ? Math.min(n, max) : 0;
}

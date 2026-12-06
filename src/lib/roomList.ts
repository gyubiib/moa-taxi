// 2번 파트(방 목록): 응답 타입과 전체 / 가까운 / 맞춤 필터 (순수 함수, 단위 테스트: roomList.test.ts)
import type { GenderPref } from "./companion";
import { haversineKm } from "./fare";
import type { RoomDetailDto } from "./types";

/** GET /api/rooms/browse 의 방 한 개 */
export type BrowseRoomDto = Pick<
  RoomDetailDto,
  | "id"
  | "regionId"
  | "regionName"
  | "overseas"
  | "originName"
  | "originLat"
  | "originLng"
  | "destName"
  | "destLat"
  | "destLng"
  | "distanceKm"
  | "departAt"
  | "capacity"
  | "occupied"
  | "status"
  | "hasDriver"
  | "hostName"
  | "hostTrust"
  | "memberCount"
  | "fare"
  | "genderRule"
  | "luggage"
  | "description"
  | "stops"
> & {
  isMember: boolean;
  /** 참여 중이면 내 팀 인원, 아니면 참여할 때 쓸 팀 인원 */
  teamSize: number;
  /** 우리 팀이 이 방에 탈 수 없는 이유 (선호 합승 조건 등). 탈 수 있으면 null */
  joinBlock: string | null;
};

export interface MyTrip {
  originLat: number;
  originLng: number;
  destLat: number;
  destLng: number;
}

/** 내 출발지·도착지에서 방의 출발지·도착지까지 직선거리(km) */
export function tripDistances(room: Pick<BrowseRoomDto, "originLat" | "originLng" | "destLat" | "destLng">, me: MyTrip) {
  return {
    originKm: haversineKm(room.originLat, room.originLng, me.originLat, me.originLng),
    destKm: haversineKm(room.destLat, room.destLng, me.destLat, me.destLng),
  };
}

/* ---------- 가까운 ---------- */

export const NEAR_RADIUS_OPTIONS = [1, 3, 5, 10, 20] as const;

export interface NearOptions {
  originKm: number; // 내 출발지와 방 출발지 사이 최대 거리
  destKm: number;   // 내 도착지와 방 도착지 사이 최대 거리
}

/** 거리 조건에 맞는 방만, 두 거리의 합이 가까운 순으로 */
export function filterNear<T extends BrowseRoomDto>(rooms: T[], me: MyTrip, opt: NearOptions) {
  return rooms
    .map((room) => ({ room, ...tripDistances(room, me) }))
    .filter((r) => r.originKm <= opt.originKm && r.destKm <= opt.destKm)
    .sort((a, b) => a.originKm + a.destKm - (b.originKm + b.destKm));
}

/* ---------- 맞춤 ---------- */

export type TimeSlot = "dawn" | "morning" | "afternoon" | "evening";

export const TIME_SLOTS: { id: TimeSlot; label: string; from: number; to: number }[] = [
  { id: "dawn", label: "새벽 0~6시", from: 0, to: 6 },
  { id: "morning", label: "오전 6~12시", from: 6, to: 12 },
  { id: "afternoon", label: "오후 12~18시", from: 12, to: 18 },
  { id: "evening", label: "저녁 18~24시", from: 18, to: 24 },
];

export interface CustomFilter {
  recruitingOnly: boolean;      // 모집 중인 방만
  fitsMyTeam: boolean;          // 우리 팀이 들어갈 자리가 있는 방만
  maxOccupied: number | null;   // 지금 탄 인원이 N명 이하인 방만 (null = 제한 없음)
  originKeyword: string;        // 출발지 이름에 포함
  destKeyword: string;          // 도착지 이름에 포함
  timeSlots: TimeSlot[];        // 출발 시간대 (비어 있으면 전체)
  maxTeamPay: number | null;    // 우리 팀 부담액 상한 (현지 통화, null = 제한 없음)
  trustedHostOnly: boolean;     // 방장 약속 지킴률 90% 이상 (첫 탑승 제외)
}

export const DEFAULT_CUSTOM_FILTER: CustomFilter = {
  recruitingOnly: true,
  fitsMyTeam: true,
  maxOccupied: null,
  originKeyword: "",
  destKeyword: "",
  timeSlots: [],
  maxTeamPay: null,
  trustedHostOnly: false,
};

/** 설정한 맞춤 필터 개수 (기본값과 다른 항목 수) */
export function activeFilterCount(f: CustomFilter): number {
  let n = 0;
  if (f.recruitingOnly !== DEFAULT_CUSTOM_FILTER.recruitingOnly) n++;
  if (f.fitsMyTeam !== DEFAULT_CUSTOM_FILTER.fitsMyTeam) n++;
  if (f.maxOccupied !== null) n++;
  if (f.originKeyword.trim()) n++;
  if (f.destKeyword.trim()) n++;
  if (f.timeSlots.length) n++;
  if (f.maxTeamPay !== null) n++;
  if (f.trustedHostOnly) n++;
  return n;
}

const norm = (s: string) => s.replace(/\s+/g, "").toLowerCase();

/** hourOf: 방 출발 시각의 시(0~23)를 구하는 함수 (화면에서는 브라우저 현지 시각) */
export function filterCustom<T extends BrowseRoomDto>(
  rooms: T[],
  f: CustomFilter,
  hourOf: (iso: string) => number = (iso) => new Date(iso).getHours(),
): T[] {
  const oKey = norm(f.originKeyword);
  const dKey = norm(f.destKeyword);
  return rooms.filter((r) => {
    if (f.recruitingOnly && r.status !== "RECRUITING") return false;
    if (f.fitsMyTeam && !r.isMember && r.capacity - r.occupied < r.teamSize) return false;
    if (f.maxOccupied !== null && r.occupied > f.maxOccupied) return false;
    if (oKey && !norm(r.originName).includes(oKey)) return false;
    if (dKey && !norm(r.destName).includes(dKey)) return false;
    if (f.timeSlots.length) {
      const h = hourOf(r.departAt);
      const ok = f.timeSlots.some((id) => {
        const s = TIME_SLOTS.find((t) => t.id === id)!;
        return h >= s.from && h < s.to;
      });
      if (!ok) return false;
    }
    if (f.maxTeamPay !== null && r.fare.teamPay > f.maxTeamPay) return false;
    if (f.trustedHostOnly) {
      const t = r.hostTrust;
      if (!t.rideCount || t.onTimeCount / t.rideCount < 0.9) return false;
    }
    return true;
  });
}

/* ---------- 선호 합승 (방 전체 성별 조건) ---------- */

export type RuleFilter = "ALL" | GenderPref;

export const RULE_FILTERS: { id: RuleFilter; label: string }[] = [
  { id: "ALL", label: "전체" },
  { id: "ANY", label: "남녀 같이" },
  { id: "MALE_ONLY", label: "남자만" },
  { id: "FEMALE_ONLY", label: "여자만" },
];

/** 방의 성별 조건(genderRule)이 고른 선호와 맞는지 */
export function matchesRule(rule: GenderPref, filter: RuleFilter): boolean {
  return filter === "ALL" || rule === filter;
}

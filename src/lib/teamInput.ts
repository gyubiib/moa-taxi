import "server-only";
// 방 만들기·참여 요청에서 팀 정보(성별 인원·선호 합승·짐·승하차 지점)를 읽는다.
// 모든 항목은 선택: teamSize 만 보내는 기존 호출(2번 파트)도 그대로 동작한다.
import { ApiError } from "./api";
import { genderKnown, intIn, isGenderPref, LUGGAGE_MAX, prefAllowedFor, type GenderPref } from "./companion";
import { haversineKm } from "./fare";
import { SERVICE_CONFIG } from "./regions";

/** 방의 출발지·도착지에서 이 거리(km)보다 먼 승하차 지점은 받지 않고 방 지점을 쓴다 */
export const OWN_POINT_MAX_KM = 10;

export interface TeamBody {
  teamSize?: number;
  maleCount?: number;
  femaleCount?: number;
  genderPref?: string;
  luggageLarge?: number;
  luggageSmall?: number;
  myOrigin?: { name?: string; lat?: number; lng?: number } | null;
  myDest?: { name?: string; lat?: number; lng?: number } | null;
}

export interface TeamInput {
  teamSize: number;
  maleCount: number;
  femaleCount: number;
  genderPref: GenderPref;
  luggageLarge: number;
  luggageSmall: number;
}

export function parseTeam(b: TeamBody): TeamInput {
  const cap = SERVICE_CONFIG.vehicleCapacity;
  const maleCount = intIn(b.maleCount, cap);
  const femaleCount = intIn(b.femaleCount, cap);
  const known = genderKnown({ maleCount, femaleCount });

  let teamSize = Number(b.teamSize);
  if (b.teamSize === undefined && known) teamSize = maleCount + femaleCount;
  if (!Number.isInteger(teamSize) || teamSize < 1 || teamSize > cap) throw new ApiError(400, `팀 인원은 1~${cap}명이어야 해요.`);
  if (known && maleCount + femaleCount !== teamSize) throw new ApiError(400, "남·여 인원의 합이 팀 인원과 달라요.");

  const genderPref: GenderPref = isGenderPref(b.genderPref) ? b.genderPref : "ANY";
  if (genderPref !== "ANY" && !known) throw new ApiError(400, "남자만·여자만을 고르려면 남·여 인원을 입력해 주세요.");
  if (!prefAllowedFor(genderPref, { maleCount, femaleCount })) {
    throw new ApiError(400, genderPref === "MALE_ONLY" ? "여성이 있는 팀은 '남자만'을 고를 수 없어요." : "남성이 있는 팀은 '여자만'을 고를 수 없어요.");
  }

  return {
    teamSize,
    maleCount,
    femaleCount,
    genderPref,
    luggageLarge: intIn(b.luggageLarge, LUGGAGE_MAX),
    luggageSmall: intIn(b.luggageSmall, LUGGAGE_MAX),
  };
}

/** 팀의 승하차 지점. 방 지점과 같거나(150m 이내) 너무 멀면 null(= 방 지점 사용) */
export function parseOwnPoint(
  p: TeamBody["myOrigin"],
  roomPoint: { lat: number; lng: number },
): { name: string; lat: number; lng: number } | null {
  if (!p) return null;
  const lat = Number(p.lat);
  const lng = Number(p.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const km = haversineKm(lat, lng, roomPoint.lat, roomPoint.lng);
  if (km < 0.15 || km > OWN_POINT_MAX_KM) return null;
  const name = String(p.name ?? "").trim().slice(0, 60) || "지도에서 선택한 위치";
  return { name, lat, lng };
}

/** Prisma RoomMember 데이터로 변환 */
export function memberData(team: TeamInput, origin: ReturnType<typeof parseOwnPoint>, dest: ReturnType<typeof parseOwnPoint>) {
  return {
    teamSize: team.teamSize,
    maleCount: team.maleCount,
    femaleCount: team.femaleCount,
    genderPref: team.genderPref,
    luggageLarge: team.luggageLarge,
    luggageSmall: team.luggageSmall,
    originName: origin?.name ?? null,
    originLat: origin?.lat ?? null,
    originLng: origin?.lng ?? null,
    destName: dest?.name ?? null,
    destLat: dest?.lat ?? null,
    destLng: dest?.lng ?? null,
  };
}

/** 시스템 메시지용 팀 설명: "2명 · 남1 여1 · 큰 캐리어 1" */
export function teamText(t: TeamInput): string {
  const parts = [`${t.teamSize}명`];
  if (genderKnown(t)) parts.push([t.maleCount && `남${t.maleCount}`, t.femaleCount && `여${t.femaleCount}`].filter(Boolean).join(" "));
  const bags = [];
  if (t.luggageLarge) bags.push(`큰 캐리어 ${t.luggageLarge}`);
  if (t.luggageSmall) bags.push(`작은 짐 ${t.luggageSmall}`);
  if (bags.length) parts.push(bags.join(" "));
  return parts.join(" · ");
}

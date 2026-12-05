// 요금 계산 모듈 (순수 함수, 단위 테스트: fare.test.ts)
//
// F (원래 요금, 단독 운행) = 기본요금 + max(0, 거리 - 기본거리) × km당 요금
// k = 차량에 탄 팀 수, n = 차량 총인원 (최대 5명)
// 총 결제액               = F × (1.35 + 0.25k − 0.05n)   ※ 팀이 1개뿐이면 할인 없이 F 그대로
// 팀당 결제액             = 총 결제액 ÷ k                 (팀 인원과 상관없이 모든 팀이 같은 금액)
// 인당 결제액             = 팀당 결제액 ÷ 그 팀 인원        → 실제 결제는 roundUnit 단위 올림 (원화 100원)
// 우리 팀 실제 결제액      = 인당 결제액(올림) × 우리 팀 인원
// 할인율(팀 기준)          = 1 − 팀당 결제액 ÷ F
// 기사님 수입             = 총 결제액, 플랫폼 수수료 = 기사님 수입 × 수수료율, 기사님 정산액 = 수입 − 수수료

import { SERVICE_CONFIG, type Currency, type FareConfig } from "./regions";

const EARTH_RADIUS_KM = 6371;

/** 두 좌표 사이 직선거리(km) */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
}

/** 예상 도로거리(km, 소수 첫째 자리) = 직선거리 × 도로 보정계수 */
export function estimateRoadKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  return Math.round(haversineKm(lat1, lng1, lat2, lng2) * SERVICE_CONFIG.roadFactor * 10) / 10;
}

/** 단위 올림 (부동소수 오차 방지) */
export function ceilTo(value: number, unit: number): number {
  return Math.ceil(Math.round((value / unit) * 1e6) / 1e6) * unit;
}

/** 단독 운행 기준 원래 요금 (현지 통화, 정수) */
export function originalFare(cfg: FareConfig, distanceKm: number): number {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) throw new Error("거리가 올바르지 않습니다");
  const extraKm = Math.max(0, distanceKm - cfg.baseDistanceKm);
  return Math.round(cfg.baseFare + extraKm * cfg.perKmFare);
}

export interface FareBreakdown {
  currency: Currency;
  original: number;        // F: 혼자 탔을 때 원래 요금
  total: number;           // 총 결제액 (모든 팀이 내는 금액 합, 원 단위 반올림)
  driverRevenue: number;   // 기사님 운행 수입 = 총 결제액
  platformFee: number;     // 플랫폼 수수료
  driverNet: number;       // 기사님 실수령
  teamCount: number;       // k: 차량에 탄 팀 수
  totalPeople: number;     // n: 차량 전체 인원
  teamShare: number;       // 팀당 결제액 (총 결제액 ÷ k, 원 단위 반올림 — 표시용)
  teamSize: number;        // 우리 팀 인원
  perPerson: number;       // 우리 팀 인당 결제액 (roundUnit 단위 올림 — 실제 결제)
  teamPay: number;         // 우리 팀 실제 결제액 = 인당 결제액 × 우리 팀 인원
  discountRate: number;    // 할인율(팀 기준, 0~1) = 1 − 팀당 결제액 ÷ F
  savings: number;         // 혼자 탔을 때 대비 절약액 = F − 우리 팀 실제 결제액
  krw: {                   // 원화 환산 (국내 지역은 동일 값)
    original: number;
    total: number;
    driverRevenue: number;
    teamShare: number;
    perPerson: number;
    teamPay: number;
    savings: number;
  };
}

export interface FareInput {
  config: FareConfig;
  distanceKm: number;
  teams: number[];   // 방에 있는 팀들의 인원 (예: [1, 1, 2]) — 아직 참여 전이면 우리 팀을 넣어서 계산
  teamIndex: number; // teams 안에서 우리 팀의 순서 (0부터)
  platformFeeRate?: number;
}

export function toKrw(amount: number, cfg: FareConfig): number {
  if (cfg.currency === "KRW") return amount;
  return Math.round((amount * cfg.krwPerUnit) / 10) * 10; // 10원 단위 반올림
}

/** 총 결제액 계수: 1.35 + 0.25k − 0.05n (팀이 1개면 1 = 할인 없음) */
export function fareMultiplier(teamCount: number, totalPeople: number): number {
  if (teamCount <= 1) return 1;
  return SERVICE_CONFIG.fareBase + SERVICE_CONFIG.farePerTeam * teamCount - SERVICE_CONFIG.farePerPerson * totalPeople;
}

export interface FareSplit {
  total: number;        // 총 결제액 (반올림 전)
  teamShare: number;    // 팀당 결제액 (반올림 전)
  perPerson: number[];  // 팀 순서대로 인당 결제액 (반올림 전)
  discountRate: number; // 할인율 (0~1)
}

/** 원래 요금 F를 팀 구성대로 나눈다 (반올림 없음 — 정답표 검증·화면 계산 공용) */
export function splitFare(original: number, teams: number[]): FareSplit {
  if (teams.length === 0) throw new Error("팀이 한 팀 이상 있어야 합니다");
  if (teams.some((t) => !Number.isInteger(t) || t < 1)) throw new Error("팀 인원은 1명 이상이어야 합니다");
  const k = teams.length;
  const n = teams.reduce((a, b) => a + b, 0);
  const total = original * fareMultiplier(k, n);
  const teamShare = total / k;
  return {
    total,
    teamShare,
    perPerson: teams.map((size) => teamShare / size),
    discountRate: original > 0 ? 1 - teamShare / original : 0,
  };
}

export function calculateFare(input: FareInput): FareBreakdown {
  const { config, distanceKm, teams, teamIndex, platformFeeRate = SERVICE_CONFIG.platformFeeRate } = input;
  if (!Number.isInteger(teamIndex) || teamIndex < 0 || teamIndex >= teams.length) throw new Error("우리 팀 순서가 올바르지 않습니다");

  const original = originalFare(config, distanceKm);
  const split = splitFare(original, teams);
  const teamSize = teams[teamIndex];
  const total = Math.round(split.total);
  const platformFee = Math.round(total * platformFeeRate);
  const perPerson = ceilTo(split.perPerson[teamIndex], config.roundUnit);
  const teamPay = perPerson * teamSize;
  const teamShare = Math.round(split.teamShare);
  const savings = original - teamPay;

  return {
    currency: config.currency,
    original,
    total,
    driverRevenue: total,
    platformFee,
    driverNet: total - platformFee,
    teamCount: teams.length,
    totalPeople: teams.reduce((a, b) => a + b, 0),
    teamShare,
    teamSize,
    perPerson,
    teamPay,
    discountRate: split.discountRate,
    savings,
    krw: {
      original: toKrw(original, config),
      total: toKrw(total, config),
      driverRevenue: toKrw(total, config),
      teamShare: toKrw(teamShare, config),
      perPerson: toKrw(perPerson, config),
      teamPay: toKrw(teamPay, config),
      savings: toKrw(savings, config),
    },
  };
}

/** 할인율 표시: 0.125 → "12.5%", 0.4625 → "46.3%", 0.15 → "15%" */
export function formatRate(rate: number): string {
  return `${Math.round(rate * 1000) / 10}%`;
}

const CURRENCY_LABEL: Record<Currency, { suffix: string; prefix?: string }> = {
  KRW: { suffix: "원" },
  JPY: { suffix: "엔" },
  VND: { suffix: "동" },
  THB: { suffix: "바트" },
};

/** 금액 표시: 12,300원 / 2,400엔 */
export function formatMoney(amount: number, currency: Currency): string {
  return `${Math.round(amount).toLocaleString("ko-KR")}${CURRENCY_LABEL[currency].suffix}`;
}

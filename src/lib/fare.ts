// 요금 계산 모듈 (순수 함수, 단위 테스트: fare.test.ts)
//
// 원래 요금(단독 운행)   = 기본요금 + max(0, 거리 - 기본거리) × km당 요금
// 기사님 운행 수입       = 원래 요금 × 1.3  (30% 프로모션, 고정)
// 1인당 금액             = 기사님 수입 ÷ 차량 전체 인원  → roundUnit 단위로 올림 (원화는 100원)
// 우리 팀 부담액         = 1인당 금액 × 우리 팀 인원
// 절약액(팀 기준)        = 원래 요금 - 우리 팀 부담액   (혼자 불렀을 때 대비)
// 플랫폼 수수료          = 기사님 수입 × 수수료율, 기사님 정산액 = 수입 - 수수료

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
  original: number;        // 원래 요금
  driverRevenue: number;   // 기사님 운행 수입 (원래 요금 × 1.3)
  platformFee: number;     // 플랫폼 수수료
  driverNet: number;       // 기사님 실수령
  totalPeople: number;     // 차량 전체 인원
  perPerson: number;       // 1인당 금액
  teamSize: number;        // 우리 팀 인원
  teamPay: number;         // 우리 팀 부담액
  savings: number;         // 혼자 탔을 때 대비 절약액(음수면 아직 손해)
  krw: {                   // 원화 환산 (국내 지역은 동일 값)
    original: number;
    driverRevenue: number;
    perPerson: number;
    teamPay: number;
    savings: number;
  };
}

export interface FareInput {
  config: FareConfig;
  distanceKm: number;
  totalPeople: number; // 차량에 탄 전체 인원 (1 이상)
  teamSize: number;    // 우리 팀 인원 (1 이상, totalPeople 이하)
  promotionRate?: number;
  platformFeeRate?: number;
}

export function toKrw(amount: number, cfg: FareConfig): number {
  if (cfg.currency === "KRW") return amount;
  return Math.round((amount * cfg.krwPerUnit) / 10) * 10; // 10원 단위 반올림
}

export function calculateFare(input: FareInput): FareBreakdown {
  const {
    config,
    distanceKm,
    totalPeople,
    teamSize,
    promotionRate = SERVICE_CONFIG.promotionRate,
    platformFeeRate = SERVICE_CONFIG.platformFeeRate,
  } = input;

  if (!Number.isInteger(totalPeople) || totalPeople < 1) throw new Error("전체 인원은 1명 이상이어야 합니다");
  if (!Number.isInteger(teamSize) || teamSize < 1) throw new Error("팀 인원은 1명 이상이어야 합니다");
  if (teamSize > totalPeople) throw new Error("팀 인원이 전체 인원보다 많을 수 없습니다");

  const original = originalFare(config, distanceKm);
  const driverRevenue = Math.round(original * (1 + promotionRate));
  const platformFee = Math.round(driverRevenue * platformFeeRate);
  const driverNet = driverRevenue - platformFee;
  const perPerson = ceilTo(driverRevenue / totalPeople, config.roundUnit);
  const teamPay = perPerson * teamSize;
  const savings = original - teamPay;

  return {
    currency: config.currency,
    original,
    driverRevenue,
    platformFee,
    driverNet,
    totalPeople,
    perPerson,
    teamSize,
    teamPay,
    savings,
    krw: {
      original: toKrw(original, config),
      driverRevenue: toKrw(driverRevenue, config),
      perPerson: toKrw(perPerson, config),
      teamPay: toKrw(teamPay, config),
      savings: toKrw(savings, config),
    },
  };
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

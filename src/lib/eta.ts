// 2번 파트(방 목록): 시간대를 고려한 예상 도착 시간 (순수 함수, 단위 테스트: eta.test.ts)
//
// 도로 거리(km)를 출발 시각부터 5분 단위로 나눠 달린다고 보고,
// 그 시각이 속한 시간대(현지 시각 기준)의 평균 속도를 적용한다.
//   출근 혼잡 07~09시 · 퇴근 혼잡 17~19시  → 느림
//   낮 10~16시                               → 보통
//   밤 20~21시                               → 조금 빠름
//   심야·새벽 22~06시                        → 빠름
// 승하차·짐 싣는 시간으로 기본 5분을 더한다. 값은 데모용 추정치다.

export type TrafficLevel = "rush" | "day" | "evening" | "night";

/** 시간대별 평균 속도(km/h) */
export const TRAFFIC_SPEED_KMH: Record<TrafficLevel, number> = {
  rush: 22,
  day: 32,
  evening: 38,
  night: 50,
};

export const TRAFFIC_LABEL: Record<TrafficLevel, string> = {
  rush: "출퇴근 혼잡 시간",
  day: "보통",
  evening: "원활",
  night: "심야 원활",
};

export const BOARDING_BUFFER_MIN = 5;
const STEP_MIN = 5;

/** 지역별 현지 시간대 (교통 혼잡 시간 판단용) */
const REGION_TIME_ZONE: Record<string, string> = {
  osaka: "Asia/Tokyo",
  danang: "Asia/Ho_Chi_Minh",
  bangkok: "Asia/Bangkok",
};

export function timeZoneOf(regionId: string): string {
  return REGION_TIME_ZONE[regionId] ?? "Asia/Seoul";
}

/** 해당 시간대에서의 시(0~23) */
export function localHour(date: Date, timeZone: string): number {
  const h = new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone }).format(date);
  return Number(h) % 24;
}

export function trafficLevel(hour: number): TrafficLevel {
  if ((hour >= 7 && hour < 10) || (hour >= 17 && hour < 20)) return "rush";
  if (hour >= 10 && hour < 17) return "day";
  if (hour >= 20 && hour < 22) return "evening";
  return "night";
}

export interface EtaResult {
  arriveAt: Date;
  durationMin: number;   // 출발~도착 예상 소요 시간(분, 승하차 포함)
  level: TrafficLevel;   // 출발 시각의 교통 상황
}

export function estimateArrival(departAt: Date, distanceKm: number, regionId: string): EtaResult {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) throw new Error("거리가 올바르지 않습니다");
  const tz = timeZoneOf(regionId);
  let remainingKm = distanceKm;
  let minutes = 0;
  let guard = 0;
  while (remainingKm > 1e-9 && guard++ < 10000) {
    const now = new Date(departAt.getTime() + minutes * 60000);
    const speed = TRAFFIC_SPEED_KMH[trafficLevel(localHour(now, tz))];
    const stepKm = (speed * STEP_MIN) / 60;
    if (remainingKm <= stepKm) {
      minutes += (remainingKm / speed) * 60;
      remainingKm = 0;
    } else {
      minutes += STEP_MIN;
      remainingKm -= stepKm;
    }
  }
  const durationMin = Math.max(1, Math.round(minutes + BOARDING_BUFFER_MIN));
  return {
    arriveAt: new Date(departAt.getTime() + durationMin * 60000),
    durationMin,
    level: trafficLevel(localHour(departAt, tz)),
  };
}

/** 75 → "1시간 15분", 40 → "40분" */
export function formatDuration(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m}분`;
  return m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
}

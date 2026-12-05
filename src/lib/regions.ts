// 서비스 지역과 지역별 요금 설정값.
// 사용자는 지도나 검색으로 아무 위치나 고르고, 지역은 좌표로 자동 판단한다 (resolveTripRegion).
// 요금 값은 실제 택시 요금을 단순화한 데모용 설정값이다.

export type Currency = "KRW" | "JPY" | "VND" | "THB";

export interface Place {
  name: string;
  lat: number;
  lng: number;
}

export interface FareConfig {
  currency: Currency;
  baseFare: number;        // 기본요금 (현지 통화)
  baseDistanceKm: number;  // 기본요금으로 가는 거리
  perKmFare: number;       // 기본거리 이후 1km당 요금
  roundUnit: number;       // 인당 결제액 올림 단위 (원화 100원 기준에 맞춘 현지 단위)
  krwPerUnit: number;      // 고정 환율: 현지 통화 1단위 = ?원
}

export interface Region {
  id: string;
  name: string;
  country: string;
  overseas: boolean;
  center: [number, number];
  zoom: number;
  radiusKm: number;   // 중심에서 이 거리 안이면 이 지역으로 판단
  fare: FareConfig;
  places: Place[];    // 데모 시드 데이터용 대표 장소 (화면에 목록으로 보여주지 않음)
}

export const REGIONS: Region[] = [
  {
    id: "jeju",
    name: "제주",
    country: "대한민국",
    overseas: false,
    center: [33.38, 126.55],
    zoom: 10,
    radiusKm: 60,
    fare: { currency: "KRW", baseFare: 4800, baseDistanceKm: 2, perKmFare: 800, roundUnit: 100, krwPerUnit: 1 },
    places: [
      { name: "제주국제공항", lat: 33.507, lng: 126.4927 },
      { name: "동문재래시장", lat: 33.512, lng: 126.526 },
      { name: "함덕해수욕장", lat: 33.5432, lng: 126.6697 },
      { name: "성산일출봉", lat: 33.459, lng: 126.9425 },
      { name: "협재해수욕장", lat: 33.394, lng: 126.2397 },
      { name: "중문관광단지", lat: 33.25, lng: 126.412 },
    ],
  },
  {
    id: "busan",
    name: "부산",
    country: "대한민국",
    overseas: false,
    center: [35.15, 129.08],
    zoom: 11,
    radiusKm: 35,
    fare: { currency: "KRW", baseFare: 4800, baseDistanceKm: 2, perKmFare: 750, roundUnit: 100, krwPerUnit: 1 },
    places: [
      { name: "김해국제공항", lat: 35.1796, lng: 128.9382 },
      { name: "부산역", lat: 35.1151, lng: 129.0422 },
      { name: "해운대해수욕장", lat: 35.1587, lng: 129.1604 },
      { name: "광안리해수욕장", lat: 35.1532, lng: 129.1187 },
      { name: "감천문화마을", lat: 35.0975, lng: 129.0106 },
      { name: "해동용궁사", lat: 35.1884, lng: 129.2233 },
    ],
  },
  {
    id: "gangneung",
    name: "강릉",
    country: "대한민국",
    overseas: false,
    center: [37.78, 128.92],
    zoom: 11,
    radiusKm: 30,
    fare: { currency: "KRW", baseFare: 4800, baseDistanceKm: 2, perKmFare: 780, roundUnit: 100, krwPerUnit: 1 },
    places: [
      { name: "강릉역", lat: 37.7636, lng: 128.8996 },
      { name: "경포해변", lat: 37.8055, lng: 128.9087 },
      { name: "안목해변 커피거리", lat: 37.772, lng: 128.947 },
      { name: "오죽헌", lat: 37.7792, lng: 128.8784 },
      { name: "주문진수산시장", lat: 37.893, lng: 128.827 },
      { name: "정동진역", lat: 37.6912, lng: 129.0343 },
    ],
  },
  {
    id: "gyeongju",
    name: "경주",
    country: "대한민국",
    overseas: false,
    center: [35.82, 129.25],
    zoom: 11,
    radiusKm: 30,
    fare: { currency: "KRW", baseFare: 4800, baseDistanceKm: 2, perKmFare: 780, roundUnit: 100, krwPerUnit: 1 },
    places: [
      { name: "신경주역", lat: 35.7982, lng: 129.139 },
      { name: "황리단길", lat: 35.838, lng: 129.21 },
      { name: "첨성대", lat: 35.8347, lng: 129.219 },
      { name: "동궁과 월지", lat: 35.8347, lng: 129.2266 },
      { name: "보문관광단지", lat: 35.842, lng: 129.287 },
      { name: "불국사", lat: 35.79, lng: 129.332 },
    ],
  },
  {
    id: "osaka",
    name: "오사카",
    country: "일본",
    overseas: true,
    center: [34.62, 135.42],
    zoom: 10,
    radiusKm: 60,
    fare: { currency: "JPY", baseFare: 600, baseDistanceKm: 1.3, perKmFare: 400, roundUnit: 10, krwPerUnit: 9.2 },
    places: [
      { name: "간사이국제공항", lat: 34.432, lng: 135.2304 },
      { name: "우메다(오사카역)", lat: 34.7025, lng: 135.4959 },
      { name: "도톤보리", lat: 34.6687, lng: 135.5013 },
      { name: "오사카성", lat: 34.6873, lng: 135.5262 },
      { name: "유니버설 스튜디오 재팬", lat: 34.6654, lng: 135.4323 },
    ],
  },
  {
    id: "danang",
    name: "다낭",
    country: "베트남",
    overseas: true,
    center: [16.0, 108.2],
    zoom: 10,
    radiusKm: 60,
    fare: { currency: "VND", baseFare: 15000, baseDistanceKm: 1, perKmFare: 17000, roundUnit: 1000, krwPerUnit: 0.055 },
    places: [
      { name: "다낭국제공항", lat: 16.0544, lng: 108.2022 },
      { name: "한시장", lat: 16.068, lng: 108.224 },
      { name: "미케비치", lat: 16.061, lng: 108.247 },
      { name: "오행산", lat: 16.0036, lng: 108.264 },
      { name: "바나힐", lat: 15.9977, lng: 107.988 },
      { name: "호이안 올드타운", lat: 15.8801, lng: 108.338 },
    ],
  },
  {
    id: "bangkok",
    name: "방콕",
    country: "태국",
    overseas: true,
    center: [13.75, 100.56],
    zoom: 11,
    radiusKm: 60,
    fare: { currency: "THB", baseFare: 35, baseDistanceKm: 1, perKmFare: 8, roundUnit: 5, krwPerUnit: 40 },
    places: [
      { name: "수완나품공항", lat: 13.69, lng: 100.7501 },
      { name: "돈므앙공항", lat: 13.9126, lng: 100.6068 },
      { name: "카오산로드", lat: 13.759, lng: 100.497 },
      { name: "왕궁", lat: 13.75, lng: 100.4913 },
      { name: "시암", lat: 13.7456, lng: 100.5347 },
      { name: "짜뚜짝시장", lat: 13.7999, lng: 100.55 },
    ],
  },
  {
    // 위 지역 밖의 국내 어디든: 국내 기본 요금
    id: "korea",
    name: "국내",
    country: "대한민국",
    overseas: false,
    center: [36.4, 127.9],
    zoom: 7,
    radiusKm: 0,
    fare: { currency: "KRW", baseFare: 4800, baseDistanceKm: 1.6, perKmFare: 830, roundUnit: 100, krwPerUnit: 1 },
    places: [],
  },
];

export function getRegion(id: string): Region | undefined {
  return REGIONS.find((r) => r.id === id);
}

/** 처음 지도 화면 (한반도 전체) */
export const DEFAULT_MAP_VIEW = { center: [36.4, 127.9] as [number, number], zoom: 6 };

/** 대한민국(제주 포함) 대략적인 범위 */
export function isInKorea(lat: number, lng: number): boolean {
  return lat >= 33.0 && lat <= 38.7 && lng >= 124.5 && lng <= 131.0;
}

function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const a =
    Math.sin(toRad(lat2 - lat1) / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(toRad(lng2 - lng1) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

/** 좌표 하나가 속한 지역 (가장 가까운 서비스 지역 → 국내 기본 → 없음) */
export function resolveRegion(lat: number, lng: number): Region | null {
  let best: { region: Region; d: number } | null = null;
  for (const r of REGIONS) {
    if (r.radiusKm <= 0) continue;
    const d = distanceKm(lat, lng, r.center[0], r.center[1]);
    if (d <= r.radiusKm && (!best || d < best.d)) best = { region: r, d };
  }
  if (best) return best.region;
  if (isInKorea(lat, lng)) return getRegion("korea")!;
  return null;
}

export const MAX_TRIP_KM = 150; // 택시 합승으로 보기 어려운 장거리 제한 (직선거리)

export type TripRegionResult = { ok: true; region: Region } | { ok: false; error: string };

/**
 * 출발지·도착지로 여정의 지역을 정한다. 요금·통화는 출발지 지역 기준.
 * - 해외는 오사카·다낭·방콕 근처만, 출발지와 도착지가 같은 지역이어야 한다
 * - 국내는 어디든 가능하지만 제주와 육지는 오갈 수 없다
 */
export function resolveTripRegion(
  origin: { lat: number; lng: number },
  dest: { lat: number; lng: number },
): TripRegionResult {
  const o = resolveRegion(origin.lat, origin.lng);
  const d = resolveRegion(dest.lat, dest.lng);
  const overseasNames = REGIONS.filter((r) => r.overseas).map((r) => r.name).join("·");
  if (!o) return { ok: false, error: `출발지가 서비스 지역이 아니에요. 해외는 ${overseasNames} 지역만 이용할 수 있어요.` };
  if (!d) return { ok: false, error: `도착지가 서비스 지역이 아니에요. 해외는 ${overseasNames} 지역만 이용할 수 있어요.` };
  if (o.overseas || d.overseas) {
    if (o.id !== d.id) return { ok: false, error: "출발지와 도착지가 같은 도시 안에 있어야 해요." };
  } else if ((o.id === "jeju") !== (d.id === "jeju")) {
    return { ok: false, error: "제주와 육지 사이는 택시로 이동할 수 없어요." };
  }
  if (distanceKm(origin.lat, origin.lng, dest.lat, dest.lng) > MAX_TRIP_KM) {
    return { ok: false, error: `출발지와 도착지가 너무 멀어요 (최대 ${MAX_TRIP_KM}km).` };
  }
  return { ok: true, region: o };
}

/** 매칭/운영 설정값 (모든 파트 공용) */
export const SERVICE_CONFIG = {
  vehicleCapacity: 5,      // 한 대 최대 승객 수(기사님 제외). 요금 공식이 최대 5명 기준
  // 총 결제액 = 원래 요금 F × (fareBase + farePerTeam × 팀 수 − farePerPerson × 총인원), 팀이 1개면 F 그대로 (src/lib/fare.ts)
  fareBase: 1.35,
  farePerTeam: 0.25,
  farePerPerson: 0.05,
  platformFeeRate: 0.1,    // 기사님 수입(= 총 결제액)에서 떼는 플랫폼 수수료
  matchTimeWindowMin: 30,  // 출발 시각 ±30분
  matchRadiusKm: 3,        // 출발지·도착지 각각 3km 이내
  roadFactor: 1.3,         // 직선거리 → 예상 도로거리 보정
};

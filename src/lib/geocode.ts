import "server-only";
// 장소 검색 / 좌표 → 장소 이름 (OpenStreetMap Nominatim, API 키 없음)
// 이용 규칙: 초당 1회 이하, 앱을 알 수 있는 User-Agent, 결과 캐시, 입력할 때마다 자동완성 금지
// https://operations.osmfoundation.org/policies/nominatim/

const BASE = "https://nominatim.openstreetmap.org";
const USER_AGENT = "MOA-TAXI/0.1 (university course project demo)";
const MIN_INTERVAL_MS = 1100;

export interface GeoPlace {
  name: string;    // 짧은 이름 (예: 제주국제공항)
  address: string; // 전체 주소
  lat: number;
  lng: number;
}

const cache = new Map<string, { at: number; value: unknown }>();
const CACHE_MS = 24 * 60 * 60 * 1000;
let queue: Promise<unknown> = Promise.resolve();
let lastCall = 0;

/** 요청을 한 줄로 세워 1.1초 간격을 지킨다 */
function throttled<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const wait = lastCall + MIN_INTERVAL_MS - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastCall = Date.now();
    return fn();
  });
  queue = run.catch(() => undefined);
  return run;
}

async function fetchJson(url: string): Promise<unknown> {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;
  const value = await throttled(async () => {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, "Accept-Language": "ko,en" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`geocode ${res.status}`);
    return res.json();
  });
  cache.set(url, { at: Date.now(), value });
  return value;
}

interface NominatimItem {
  lat: string;
  lon: string;
  name?: string;
  display_name: string;
  address?: Record<string, string>;
}

/** 이름이 비어 있으면 주소에서 짧은 이름을 만든다 */
function shortName(item: NominatimItem): string {
  if (item.name && item.name.trim()) return item.name.trim();
  const a = item.address ?? {};
  const road = a.road ? `${a.road}${a.house_number ? ` ${a.house_number}` : ""}` : "";
  return (
    road ||
    a.amenity ||
    a.tourism ||
    a.neighbourhood ||
    a.quarter ||
    a.suburb ||
    a.village ||
    a.town ||
    a.city ||
    item.display_name.split(",")[0]
  ).trim();
}

/** 한국식 주소 순서(큰 단위 → 작은 단위)로 정리 */
function prettyAddress(display: string): string {
  const parts = display.split(",").map((p) => p.trim()).filter((p) => p && !/^\d{5}$/.test(p));
  return parts.reverse().slice(1).join(" ");
}

function toPlace(item: NominatimItem): GeoPlace {
  const name = shortName(item).slice(0, 60);
  let address = prettyAddress(item.display_name);
  if (address.endsWith(` ${name}`)) address = address.slice(0, -name.length - 1); // 끝에 붙은 이름 중복 제거
  return {
    name,
    address: address.slice(0, 120),
    lat: Number(item.lat),
    lng: Number(item.lon),
  };
}

export async function searchPlaces(query: string): Promise<GeoPlace[]> {
  const q = encodeURIComponent(query.trim());
  const data = (await fetchJson(`${BASE}/search?q=${q}&format=jsonv2&addressdetails=1&limit=6`)) as NominatimItem[];
  const seen = new Set<string>();
  return data
    .map(toPlace)
    .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
    .filter((p) => {
      // 같은 이름·주소가 여러 번 나오면(건물·출입구 등) 하나만 보여준다
      const key = `${p.name}|${p.address}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

export async function reversePlace(lat: number, lng: number): Promise<GeoPlace | null> {
  // 같은 지점 근처는 캐시를 함께 쓰도록 소수 5자리(약 1m)로 맞춘다
  const la = lat.toFixed(5);
  const lo = lng.toFixed(5);
  const data = (await fetchJson(`${BASE}/reverse?lat=${la}&lon=${lo}&format=jsonv2&addressdetails=1&zoom=18`)) as
    | NominatimItem
    | { error: string };
  if ("error" in data) return null;
  const place = toPlace(data);
  return { ...place, lat, lng }; // 사용자가 누른 정확한 좌표를 유지
}

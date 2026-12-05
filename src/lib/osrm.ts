import "server-only";
// 실제 도로 경로 (OSRM 공개 서버, API 키 없음)
// 데모 서버라 요청을 아껴 쓴다: 같은 경로는 캐시, 동시에 한 건씩, 실패하면 직선으로 대신 그린다(호출하는 쪽에서 처리)
// https://github.com/Project-OSRM/osrm-backend/wiki/Demo-server
import { straightKm, type LatLng } from "./route";

const BASE = "https://router.project-osrm.org/route/v1/driving";
const USER_AGENT = "MOA-TAXI/0.1 (university course project demo)";
const CACHE_MS = 6 * 60 * 60 * 1000;
const MAX_POINTS = 16;
const MAX_DETOUR = 3; // 도로 거리가 직선거리의 3배(+10km)를 넘으면 잘못된 경로로 본다

export interface RoadRoute {
  coords: [number, number][]; // [lat, lng] 목록 (Leaflet 순서)
  km: number;                 // 도로 거리 (소수 첫째 자리)
  min: number;                // 예상 소요 시간(분, 교통 상황 미반영)
}

const cache = new Map<string, { at: number; value: RoadRoute }>();
let queue: Promise<unknown> = Promise.resolve();

function serial<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn);
  queue = run.catch(() => undefined);
  return run;
}

export async function roadRoute(points: LatLng[]): Promise<RoadRoute> {
  if (points.length < 2 || points.length > MAX_POINTS) throw new Error("경유지 개수가 올바르지 않습니다");
  // 소수 5자리(약 1m)로 맞춰 캐시 키를 만든다
  const path = points.map((p) => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`).join(";");
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;

  const value = await serial(async () => {
    // continue_straight=false: 승하차 지점에서 차를 돌릴 수 있게 한다 (막다른 길에 찍힌 지점에서 페리로 빠지는 우회 방지)
    const res = await fetch(`${BASE}/${path}?overview=full&geometries=geojson&continue_straight=false`, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`OSRM ${res.status}`);
    const data = (await res.json()) as {
      code: string;
      routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[];
    };
    const r = data.code === "Ok" ? data.routes?.[0] : undefined;
    if (!r) throw new Error(`OSRM ${data.code}`);
    // 직선거리보다 지나치게 먼 경로(페리·바다 건너 우회 등)는 믿지 않고 직선으로 대신 그린다
    const straight = straightKm(points);
    if (r.distance / 1000 > straight * MAX_DETOUR + 10) throw new Error(`우회가 너무 큼 (${Math.round(r.distance / 1000)}km, 직선 ${straight}km)`);
    return {
      coords: r.geometry.coordinates.map(([lng, lat]) => [lat, lng] as [number, number]),
      km: Math.round(r.distance / 100) / 10,
      min: Math.max(1, Math.round(r.duration / 60)),
    };
  });
  cache.set(path, { at: Date.now(), value });
  if (cache.size > 500) cache.delete(cache.keys().next().value!);
  return value;
}

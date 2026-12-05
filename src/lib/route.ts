// 경유지 경로: 팀마다 승차·하차 지점이 다를 때 모두 들르는 가장 짧은 순서 (순수 함수, 단위 테스트: route.test.ts)
//
// - 같은 차를 타므로 모든 승차를 먼저 하고, 그다음 하차한다 (승차 → 하차 순서는 항상 지켜짐)
// - 150m 안에 있는 지점은 한 곳으로 합친다 (예: 모두 같은 공항에서 탐)
// - 지점 수가 적어서(팀 최대 7) 승차 순서 × 하차 순서를 모두 따져 직선거리 합이 가장 짧은 순서를 고른다
//   실제 도로 모양·거리는 이 순서를 경로 서버(OSRM)에 보내 받아온다 (src/lib/osrm.ts)
import { haversineKm } from "./fare";

export interface LatLng {
  lat: number;
  lng: number;
}

export interface TripPoint extends LatLng {
  name: string;
}

export interface TeamTrip {
  teamName: string;
  origin: TripPoint;
  dest: TripPoint;
}

export interface RouteStop extends TripPoint {
  kind: "pickup" | "dropoff";
  order: number;    // 1부터
  teams: string[];  // 이 지점에서 타거나 내리는 팀
}

const MERGE_KM = 0.15;

interface Cluster extends TripPoint {
  teams: string[];
}

function cluster(points: { point: TripPoint; team: string }[]): Cluster[] {
  const out: Cluster[] = [];
  for (const { point, team } of points) {
    const hit = out.find((c) => haversineKm(c.lat, c.lng, point.lat, point.lng) <= MERGE_KM);
    if (hit) {
      if (!hit.teams.includes(team)) hit.teams.push(team);
    } else {
      out.push({ ...point, teams: [team] });
    }
  }
  return out;
}

function permutations<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items.slice()];
  const out: T[][] = [];
  items.forEach((item, i) => {
    const rest = [...items.slice(0, i), ...items.slice(i + 1)];
    for (const p of permutations(rest)) out.push([item, ...p]);
  });
  return out;
}

const dist = (a: LatLng, b: LatLng) => haversineKm(a.lat, a.lng, b.lat, b.lng);

function pathKm(pts: LatLng[]): number {
  let s = 0;
  for (let i = 1; i < pts.length; i++) s += dist(pts[i - 1], pts[i]);
  return s;
}

/** 승차 지점들 → 하차 지점들을 잇는 가장 짧은 순서 */
export function planStops(teams: TeamTrip[]): RouteStop[] {
  if (teams.length === 0) return [];
  const pickups = cluster(teams.map((t) => ({ point: t.origin, team: t.teamName })));
  const drops = cluster(teams.map((t) => ({ point: t.dest, team: t.teamName })));

  const dropPerms = permutations(drops);
  // 하차 순서는 마지막 승차 지점에만 영향을 받으므로 시작점마다 한 번만 계산
  const bestDropFrom = new Map<Cluster, { km: number; order: Cluster[] }>();
  const bestDrop = (from: Cluster) => {
    const hit = bestDropFrom.get(from);
    if (hit) return hit;
    let best = { km: Infinity, order: drops };
    for (const p of dropPerms) {
      const km = dist(from, p[0]) + pathKm(p);
      if (km < best.km) best = { km, order: p };
    }
    bestDropFrom.set(from, best);
    return best;
  };

  let best = { km: Infinity, pick: pickups, drop: drops };
  for (const p of permutations(pickups)) {
    const tail = bestDrop(p[p.length - 1]);
    const km = pathKm(p) + tail.km;
    if (km < best.km) best = { km, pick: p, drop: tail.order };
  }

  return [
    ...best.pick.map((c) => ({ ...c, kind: "pickup" as const })),
    ...best.drop.map((c) => ({ ...c, kind: "dropoff" as const })),
  ].map((s, i) => ({ name: s.name, lat: s.lat, lng: s.lng, teams: s.teams, kind: s.kind, order: i + 1 }));
}

/** 경유지가 있는지 (승차 또는 하차 지점이 2곳 이상) */
export function hasWaypoints(stops: RouteStop[]): boolean {
  return stops.length > 2;
}

/** 직선거리 합(km, 소수 첫째 자리) — 경로 서버를 못 쓸 때 대신 보여준다 */
export function straightKm(stops: LatLng[]): number {
  return Math.round(pathKm(stops) * 10) / 10;
}

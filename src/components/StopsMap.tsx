"use client";
// 2번(방 목록)·4번(기사님) 카드용 경유지 경로 지도
// 3번 채팅방(RoomInfo)과 같은 방식: 경유지가 있으면 번호 붙은 승차·하차 마커, 도로 최단 경로(useRoadRoute, 실패 시 직선)
import { useMemo } from "react";
import MapView, { type MapMarker } from "@/components/MapView";
import { useRoadRoute } from "@/components/useRoadRoute";
import { hasWaypoints, straightKm, type RouteStop } from "@/lib/route";

export function StopsMap({ stops, className = "h-40" }: { stops: RouteStop[]; className?: string }) {
  const key = stops.map((s) => `${s.kind}:${s.lat},${s.lng}:${s.teams.join("/")}`).join("|");
  const waypoints = hasWaypoints(stops);
  const markers = useMemo<MapMarker[]>(
    () =>
      stops.map((s) => ({
        lat: s.lat,
        lng: s.lng,
        kind: waypoints ? (s.kind === "pickup" ? "pickup" : "dropoff") : s.kind === "pickup" ? "origin" : "dest",
        text: waypoints ? `${s.order} ${s.kind === "pickup" ? "승차" : "하차"}` : undefined,
        label: `${s.order}. ${s.kind === "pickup" ? "승차" : "하차"}: ${s.name} (${s.teams.join(", ")})`,
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const points = useMemo(() => stops.map((s) => ({ lat: s.lat, lng: s.lng })), [key]);
  const road = useRoadRoute(points.length >= 2 ? points : null);
  if (stops.length === 0) return null;

  return (
    <div className="overflow-hidden rounded-xl bg-white ring-1 ring-slate-200">
      <MapView className={className} center={[stops[0].lat, stops[0].lng]} markers={markers} route={road.line} routeDashed={!road.road} fitKey={key} />
      <p className="px-3 py-1.5 text-[11px] text-slate-500">
        {road.road
          ? `🛣️ ${waypoints ? `경유지 ${stops.length - 2}곳을 거치는 ` : ""}최단 도로 경로 약 ${road.km}km · 약 ${road.min}분`
          : road.loading
            ? "🛣️ 도로 경로를 불러오는 중…"
            : `도로 경로를 불러오지 못해 직선으로 표시했어요 · 직선 약 ${straightKm(points)}km`}
      </p>
      {waypoints && (
        <ol className="space-y-0.5 border-t border-slate-100 px-3 py-2 text-xs">
          {stops.map((s) => (
            <li key={`${s.kind}-${s.order}`} className="flex items-start gap-2">
              <span className={`mt-px flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white ${s.kind === "pickup" ? "bg-blue-600" : "bg-rose-600"}`}>
                {s.order}
              </span>
              <span className="min-w-0">
                <b>{s.kind === "pickup" ? "승차" : "하차"}</b> {s.name} <span className="text-slate-400">· {s.teams.join(", ")}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

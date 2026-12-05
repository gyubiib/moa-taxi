"use client";
// Leaflet 지도 (브라우저 전용 — components/Map.tsx 에서 ssr:false 로 불러온다)
import L from "leaflet";
import { useEffect, useRef } from "react";

export interface MapMarker {
  lat: number;
  lng: number;
  label?: string;
  kind: "origin" | "dest" | "place" | "me" | "pin" | "pickup" | "dropoff";
  /** 마커에 쓸 글자 (기본: 출발/도착/📍). 예: 경유지 번호 "1" */
  text?: string;
  onClick?: () => void;
}

export interface MapProps {
  center: [number, number];
  zoom?: number;
  markers?: MapMarker[];
  /** 경로 선: [lat, lng] 목록 (출발→도착 두 점이거나, 실제 도로 경로처럼 여러 점) */
  route?: [number, number][] | null;
  /** true 면 점선(직선 연결), false 면 실선(실제 도로 경로). 기본 true */
  routeDashed?: boolean;
  /** 마커가 바뀌면 모두 보이게 맞춤 */
  fitKey?: string;
  onMapClick?: (lat: number, lng: number) => void;
  interactive?: boolean;
  className?: string;
}

const STYLES: Record<MapMarker["kind"], { bg: string; size: number; text?: string }> = {
  origin: { bg: "#2563eb", size: 30, text: "출발" },
  dest: { bg: "#e11d48", size: 30, text: "도착" },
  me: { bg: "#16a34a", size: 26, text: "📍" },
  pin: { bg: "#f59e0b", size: 26, text: "📍" },
  pickup: { bg: "#2563eb", size: 24, text: "승" },
  dropoff: { bg: "#e11d48", size: 24, text: "하" },
  place: { bg: "#64748b", size: 12 },
};

function icon(m: MapMarker) {
  const s = STYLES[m.kind];
  if (m.kind === "place") {
    return L.divIcon({
      className: "",
      iconSize: [12, 12],
      iconAnchor: [6, 6],
      html: `<div style="width:12px;height:12px;border-radius:50%;background:${s.bg};border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.4)"></div>`,
    });
  }
  return L.divIcon({
    className: "",
    iconSize: [s.size + 14, s.size],
    iconAnchor: [(s.size + 14) / 2, s.size],
    html: `<div style="display:flex;align-items:center;justify-content:center;height:${s.size}px;padding:0 7px;border-radius:999px;background:${s.bg};color:#fff;font-size:11px;font-weight:700;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);white-space:nowrap">${escapeHtml(m.text ?? s.text ?? "")}</div>`,
  });
}

function escapeHtml(t: string) {
  return t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export default function LeafletMap({
  center,
  zoom = 11,
  markers = [],
  route,
  routeDashed = true,
  fitKey,
  onMapClick,
  interactive = true,
  className = "h-64",
}: MapProps) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const clickRef = useRef(onMapClick);
  const fitRef = useRef<() => void>(() => {});

  useEffect(() => {
    clickRef.current = onMapClick;
  }, [onMapClick]);

  // 지도 생성 (1회)
  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, {
      center,
      zoom,
      zoomControl: interactive,
      dragging: interactive,
      scrollWheelZoom: interactive,
      doubleClickZoom: interactive,
      touchZoom: interactive,
      boxZoom: interactive,
      keyboard: interactive,
      attributionControl: true,
    });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap",
    }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    m.on("click", (e: L.LeafletMouseEvent) => clickRef.current?.(e.latlng.lat, e.latlng.lng));
    map.current = m;

    // 부모 크기가 바뀌면(접기/펼치기) 타일을 다시 맞춘다
    let hadSize = el.current.clientWidth > 0 && el.current.clientHeight > 0;
    const ro = new ResizeObserver((entries) => {
      m.invalidateSize();
      const { width, height } = entries[0].contentRect;
      if (!hadSize && width > 0 && height > 0) {
        hadSize = true;
        fitRef.current();
      }
    });
    ro.observe(el.current);
    return () => {
      ro.disconnect();
      m.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 마커·경로 다시 그리기
  useEffect(() => {
    const g = layer.current;
    if (!g) return;
    g.clearLayers();
    if (route && route.length >= 2) {
      L.polyline(route, routeDashed ? { color: "#4f46e5", weight: 4, dashArray: "8 8", opacity: 0.8 } : { color: "#4f46e5", weight: 5, opacity: 0.85 }).addTo(g);
    }
    for (const mk of markers) {
      const marker = L.marker([mk.lat, mk.lng], { icon: icon(mk), zIndexOffset: mk.kind === "place" ? 0 : 1000 });
      if (mk.label) marker.bindTooltip(mk.label, { direction: "top", offset: [0, mk.kind === "place" ? -6 : -28] });
      if (mk.onClick) marker.on("click", mk.onClick);
      marker.addTo(g);
    }
  }, [markers, route, routeDashed]);

  // 출발·도착 등 주요 마커가 모두 보이게 맞춘다
  useEffect(() => {
    fitRef.current = () => {
      const m = map.current;
      if (!m) return;
      const pts = markers.filter((x) => x.kind !== "place").map((x) => L.latLng(x.lat, x.lng));
      if (pts.length >= 2) m.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 15 });
      else if (pts.length === 1) m.setView(pts[0], Math.max(m.getZoom(), zoom >= 14 ? zoom : 14));
      else m.setView(center, zoom);
    };
  });

  // 지역이 바뀌는 등 fitKey가 바뀌면 화면 맞춤
  useEffect(() => {
    fitRef.current();
  }, [fitKey]);

  return <div ref={el} className={`w-full overflow-hidden ${className}`} />;
}

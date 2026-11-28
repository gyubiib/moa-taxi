"use client";
import dynamic from "next/dynamic";
import type { MapProps } from "./LeafletMap";

export type { MapMarker, MapProps } from "./LeafletMap";

// Leaflet은 window가 필요하므로 서버 렌더링을 끈다
const LeafletMap = dynamic(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-slate-100 text-sm text-slate-400">
      지도 불러오는 중…
    </div>
  ),
});

/** className 으로 크기(높이)를 지정한다. 예: className="h-64" */
export default function MapView({ className = "h-64", ...props }: MapProps) {
  return (
    <div className={`relative isolate w-full ${className}`}>
      <LeafletMap {...props} className="h-full" />
    </div>
  );
}

"use client";
// 지점들을 순서대로 잇는 실제 도로 경로를 가져온다. 실패하거나 불러오는 동안에는 직선으로 그린다
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { LatLng } from "@/lib/route";

export interface RoadRouteState {
  line: [number, number][] | null; // 지도에 그릴 선
  road: boolean;                    // 실제 도로 경로인지 (false 면 직선)
  km: number | null;
  min: number | null;
  loading: boolean;
}

export function useRoadRoute(points: LatLng[] | null): RoadRouteState {
  const key = points && points.length >= 2 ? points.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join(";") : "";
  const [result, setResult] = useState<{ key: string; coords: [number, number][]; km: number; min: number } | null>(null);
  const [failedKey, setFailedKey] = useState("");

  useEffect(() => {
    if (!key) return;
    let alive = true;
    // 지도를 누를 때마다 요청하지 않도록 잠깐 기다린다
    const t = setTimeout(() => {
      api<{ route: { coords: [number, number][]; km: number; min: number } | null }>(`/api/route?pts=${encodeURIComponent(key)}`)
        .then(({ route }) => {
          if (!alive) return;
          if (route) setResult({ key, ...route });
          else setFailedKey(key);
        })
        .catch(() => alive && setFailedKey(key));
    }, 400);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [key]);

  if (!key || !points) return { line: null, road: false, km: null, min: null, loading: false };
  if (result?.key === key) return { line: result.coords, road: true, km: result.km, min: result.min, loading: false };
  return {
    line: points.map((p) => [p.lat, p.lng]),
    road: false,
    km: null,
    min: null,
    loading: failedKey !== key,
  };
}

"use client";
// 위치공유: 휴대폰 GPS로 현재 위치를 잡거나, 지도에서 직접 찍어 채팅으로 보낸다
import { useEffect, useMemo, useState } from "react";
import MapView, { type MapMarker } from "@/components/MapView";
import { haversineKm } from "@/lib/fare";

interface Props {
  origin: { name: string; lat: number; lng: number };
  onSend: (lat: number, lng: number, label: string) => Promise<void>;
  onClose: () => void;
}

type Gps = "idle" | "locating" | "ok" | "failed";

export function LocationPicker({ origin, onSend, onClose }: Props) {
  const [pin, setPin] = useState<{ lat: number; lng: number; label: string } | null>(null);
  const [gps, setGps] = useState<Gps>(() => ("geolocation" in navigator ? "locating" : "failed"));
  const [gpsError, setGpsError] = useState(() => ("geolocation" in navigator ? "" : "이 브라우저는 위치 기능을 지원하지 않아요."));
  const [sending, setSending] = useState(false);

  /** GPS 요청 (결과는 콜백에서 반영) */
  function requestPosition() {
    if (!("geolocation" in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPin({ lat: pos.coords.latitude, lng: pos.coords.longitude, label: "내 현재 위치" });
        setGps("ok");
      },
      (err) => {
        setGps("failed");
        setGpsError(
          err.code === err.PERMISSION_DENIED
            ? "위치 권한이 거부되었어요. 지도를 눌러 위치를 직접 골라 주세요."
            : "현재 위치를 가져오지 못했어요. 지도를 눌러 위치를 직접 골라 주세요.",
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    );
  }

  function locate() {
    if (!("geolocation" in navigator)) return;
    setGps("locating");
    requestPosition();
  }

  // 창이 열리면 바로 현재 위치를 찾는다
  useEffect(requestPosition, []);

  const markers = useMemo<MapMarker[]>(() => {
    const list: MapMarker[] = [{ ...origin, kind: "origin", label: `출발지: ${origin.name}` }];
    if (pin) list.push({ lat: pin.lat, lng: pin.lng, kind: pin.label === "내 현재 위치" ? "me" : "pin", label: pin.label });
    return list;
  }, [origin, pin]);

  const far = pin && haversineKm(pin.lat, pin.lng, origin.lat, origin.lng) > 30;

  async function send() {
    if (!pin || sending) return;
    setSending(true);
    try {
      await onSend(pin.lat, pin.lng, pin.label);
      onClose();
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[1700] flex items-end justify-center bg-black/50" onClick={onClose}>
      <div className="w-full max-w-[430px] rounded-t-3xl bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-bold">📍 위치 공유</h3>
          <button onClick={onClose} className="rounded-lg px-2 py-1 text-slate-500" aria-label="닫기">
            ✕
          </button>
        </div>

        <div className="overflow-hidden rounded-2xl ring-1 ring-slate-200">
          <MapView
            className="h-64"
            center={[origin.lat, origin.lng]}
            zoom={15}
            markers={markers}
            fitKey={pin ? `${pin.lat},${pin.lng}` : "origin"}
            onMapClick={(lat, lng) => setPin({ lat, lng, label: "만날 장소" })}
          />
        </div>

        <p className="mt-2 min-h-[2.5em] text-xs text-slate-500">
          {gps === "locating" && "현재 위치를 찾는 중이에요…"}
          {gps === "failed" && <span className="text-rose-600">{gpsError}</span>}
          {gps === "ok" && "현재 위치를 찾았어요. 다른 곳을 보내려면 지도를 누르세요."}
          {gps === "idle" && "지도를 눌러 만날 장소를 고르세요."}
          {far && <span className="block text-amber-600">⚠️ 선택한 위치가 출발지에서 30km 이상 떨어져 있어요.</span>}
        </p>

        <div className="mt-2 grid grid-cols-2 gap-2">
          <button onClick={locate} disabled={gps === "locating"} className="rounded-xl bg-slate-100 py-2.5 text-sm font-semibold disabled:opacity-50">
            🎯 내 위치 다시 찾기
          </button>
          <button onClick={() => setPin({ lat: origin.lat, lng: origin.lng, label: `${origin.name}(출발지)에서 만나요` })} className="rounded-xl bg-slate-100 py-2.5 text-sm font-semibold">
            🚩 출발지로 지정
          </button>
        </div>
        <button
          onClick={send}
          disabled={!pin || sending}
          className="mt-2 w-full rounded-xl bg-indigo-600 py-3.5 text-sm font-bold text-white disabled:opacity-40"
        >
          {sending ? "보내는 중…" : pin ? `“${pin.label}” 보내기` : "위치를 먼저 골라 주세요"}
        </button>
      </div>
    </div>
  );
}

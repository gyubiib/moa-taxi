"use client";
// 2번 파트: "+ 등록하기" 바텀시트 — 출발지·도착지·출발 시간·모집 인원(우리 팀 인원)으로 새 방 만들기
// 방 만들기는 공용 API POST /api/rooms 를 그대로 사용한다.
import { useState } from "react";
import { PlaceSearchField, type PickedPlace } from "@/components/PlaceSearchField";
import { Stepper } from "@/components/Stepper";
import { api, errorMessage, toDateInput, toTimeInput } from "@/lib/client";
import { estimateRoadKm } from "@/lib/fare";
import { resolveTripRegion, SERVICE_CONFIG } from "@/lib/regions";

interface Props {
  initialOrigin: PickedPlace | null;
  initialDest: PickedPlace | null;
  initialTime: Date | null;
  initialSize: number;
  onClose: () => void;
  onCreated: (id: string) => void;
}

function defaultDepart(initial: Date | null) {
  if (initial && initial.getTime() > Date.now()) return initial;
  const d = new Date(Date.now() + 30 * 60000);
  d.setMinutes(Math.ceil(d.getMinutes() / 10) * 10, 0, 0);
  return d;
}

export function CreateRoomSheet({ initialOrigin, initialDest, initialTime, initialSize, onClose, onCreated }: Props) {
  const start = defaultDepart(initialTime);
  const [origin, setOrigin] = useState<PickedPlace | null>(initialOrigin);
  const [dest, setDest] = useState<PickedPlace | null>(initialDest);
  const [active, setActive] = useState<"origin" | "dest">("origin");
  const [date, setDate] = useState(toDateInput(start));
  const [time, setTime] = useState(toTimeInput(start));
  const [teamSize, setTeamSize] = useState(initialSize);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function validate(): string | null {
    if (!origin) return "출발지를 검색해서 선택해 주세요.";
    if (!dest) return "도착지를 검색해서 선택해 주세요.";
    const trip = resolveTripRegion(origin, dest);
    if (!trip.ok) return trip.error;
    if (estimateRoadKm(origin.lat, origin.lng, dest.lat, dest.lng) < 0.5) return "출발지와 도착지가 너무 가까워요.";
    const departAt = new Date(`${date}T${time}`);
    if (!date || !time || Number.isNaN(departAt.getTime())) return "출발 날짜와 시간을 선택해 주세요.";
    if (departAt.getTime() < Date.now() - 5 * 60000) return "출발 시간은 지금 이후로 선택해 주세요.";
    return null;
  }

  async function submit() {
    const v = validate();
    if (v) {
      setError(v);
      return;
    }
    setSaving(true);
    setError("");
    try {
      const { id } = await api<{ id: string }>("/api/rooms", {
        method: "POST",
        body: JSON.stringify({
          originName: origin!.name,
          originLat: origin!.lat,
          originLng: origin!.lng,
          destName: dest!.name,
          destLat: dest!.lat,
          destLng: dest!.lng,
          departAt: new Date(`${date}T${time}`).toISOString(),
          teamSize,
        }),
      });
      onCreated(id);
    } catch (e) {
      setError(errorMessage(e));
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[1500] mx-auto flex max-w-[430px] flex-col justify-end bg-slate-900/40" onClick={onClose}>
      <div className="max-h-[90dvh] overflow-y-auto rounded-t-3xl bg-white p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200" />
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">동승방 등록하기</h2>
          <button onClick={onClose} className="rounded-lg px-2 py-1 text-slate-400" aria-label="닫기">
            ✕
          </button>
        </div>
        <p className="mt-1 text-xs text-slate-500">원하는 방이 없으면 직접 만들어 동승자를 모집해 보세요.</p>

        <div className="mt-4 space-y-2">
          <PlaceSearchField
            kind="origin"
            active={active === "origin"}
            value={origin}
            onActivate={() => setActive("origin")}
            onPick={(p) => {
              setOrigin(p);
              setActive("dest");
              setError("");
            }}
            onClear={() => setOrigin(null)}
          />
          <PlaceSearchField
            kind="dest"
            active={active === "dest"}
            value={dest}
            onActivate={() => setActive("dest")}
            onPick={(p) => {
              setDest(p);
              setError("");
            }}
            onClear={() => setDest(null)}
          />
        </div>

        <p className="mt-4 text-xs font-bold text-slate-500">출발 시간</p>
        <div className="mt-1 grid grid-cols-2 gap-2">
          <input
            type="date"
            value={date}
            min={toDateInput(new Date())}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold"
          />
          <input
            type="time"
            value={time}
            step={600}
            onChange={(e) => setTime(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold"
          />
        </div>

        <div className="mt-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500">모집 인원 (우리 팀, 본인 포함)</p>
            <p className="text-[11px] text-slate-400">
              남은 {SERVICE_CONFIG.vehicleCapacity - teamSize}자리에 동승자를 모집해요 (벤티 최대 {SERVICE_CONFIG.vehicleCapacity}명)
            </p>
          </div>
          <Stepper value={teamSize} min={1} max={SERVICE_CONFIG.vehicleCapacity} onChange={setTeamSize} />
        </div>

        {error && <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">{error}</p>}

        <button
          onClick={submit}
          disabled={saving}
          className="mt-5 w-full rounded-xl bg-indigo-600 py-3.5 text-sm font-bold text-white active:bg-indigo-700 disabled:opacity-50"
        >
          {saving ? "등록하는 중…" : "등록하기"}
        </button>
      </div>
    </div>
  );
}

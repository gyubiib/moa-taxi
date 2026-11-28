"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { promiseRate, type Trust } from "@/lib/trust";
import type { RoomStatus } from "@/lib/types";

/* ---------- 약속 지킴률 (신뢰 지표) ---------- */
export function TrustBadge({
  trust,
  showRides = false,
  driver = false,
  className = "",
}: {
  trust: Trust;
  showRides?: boolean;
  driver?: boolean;
  className?: string;
}) {
  const rate = promiseRate(trust);
  if (rate === null) {
    return (
      <span className={`inline-flex items-center gap-0.5 rounded-full bg-lime-50 px-1.5 py-0.5 text-[11px] font-semibold text-lime-700 ${className}`}>
        🌱 첫 {driver ? "운행" : "탑승"}
      </span>
    );
  }
  const color =
    rate >= 95 ? "bg-indigo-50 text-indigo-700" : rate >= 85 ? "bg-teal-50 text-teal-700" : rate >= 70 ? "bg-amber-50 text-amber-700" : "bg-rose-50 text-rose-700";
  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      <span className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${color}`} title="약속 시간에 맞춰 탑승한 비율">
        ⏰ 약속 {rate}%
      </span>
      {showRides && (
        <span className="text-[11px] text-slate-400">
          {driver ? "운행" : "탑승"} {trust.rideCount.toLocaleString("ko-KR")}회
        </span>
      )}
    </span>
  );
}

/* ---------- 방 상태 ---------- */
export function StatusBadge({ status }: { status: RoomStatus }) {
  return status === "RECRUITING" ? (
    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-700">모집 중</span>
  ) : (
    <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-bold text-slate-600">모집 완료</span>
  );
}

/* ---------- 인원 게이지 ---------- */
export function SeatGauge({ occupied, capacity }: { occupied: number; capacity: number }) {
  const pct = Math.min(100, (occupied / capacity) * 100);
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
        <div className="h-full rounded-full bg-indigo-500 transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
      <span className="shrink-0 text-xs font-bold text-slate-700">
        {occupied}/{capacity}명
      </span>
    </div>
  );
}

export function Spinner({ label = "불러오는 중…" }: { label?: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 py-16 text-sm text-slate-500">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
      {label}
    </div>
  );
}

/* ---------- 토스트 (어디서나 toast("메시지") 호출) ---------- */
type Toast = { id: number; text: string; tone: "info" | "error" };
let toasts: Toast[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
let seq = 0;

export function toast(text: string, tone: Toast["tone"] = "info") {
  const id = ++seq;
  toasts = [...toasts, { id, text, tone }];
  emit();
  setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== id);
    emit();
  }, 2800);
}

const EMPTY: Toast[] = [];
export function Toaster() {
  const list = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => toasts,
    () => EMPTY,
  );
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[2000] mx-auto flex max-w-[430px] flex-col items-center gap-2 px-4">
      {list.map((t) => (
        <div
          key={t.id}
          className={`toast-in rounded-xl px-4 py-2.5 text-sm font-medium text-white shadow-lg ${t.tone === "error" ? "bg-rose-600" : "bg-slate-900/90"}`}
        >
          {t.text}
        </div>
      ))}
    </div>
  );
}

/* ---------- 1초마다 다시 그리기 (남은 시간 표시용) ---------- */
export function useTick(ms = 30000) {
  const [, set] = useState(0);
  useEffect(() => {
    const t = setInterval(() => set((x) => x + 1), ms);
    return () => clearInterval(t);
  }, [ms]);
}

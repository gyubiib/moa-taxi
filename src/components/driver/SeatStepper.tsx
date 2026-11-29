"use client";
// 4번 파트: 차량 인승 선택 (공용 Stepper 는 "명" 단위라 따로 둔다)
import { SEAT_MAX, SEAT_MIN } from "@/lib/driver";

export function SeatStepper({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const btn = "h-8 w-8 rounded-lg bg-white text-lg font-bold shadow-sm disabled:opacity-40";
  return (
    <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
      <button type="button" onClick={() => onChange(Math.max(SEAT_MIN, value - 1))} disabled={value <= SEAT_MIN} className={btn} aria-label="인승 줄이기">
        −
      </button>
      <span className="w-14 text-center text-sm font-bold">{value}인승</span>
      <button type="button" onClick={() => onChange(Math.min(SEAT_MAX, value + 1))} disabled={value >= SEAT_MAX} className={btn} aria-label="인승 늘리기">
        +
      </button>
    </div>
  );
}

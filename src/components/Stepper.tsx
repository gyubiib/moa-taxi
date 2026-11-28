"use client";

export function Stepper({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        className="h-8 w-8 rounded-lg bg-white text-lg font-bold shadow-sm disabled:opacity-40"
        aria-label="인원 줄이기"
      >
        −
      </button>
      <span className="w-10 text-center text-sm font-bold">{value}명</span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        className="h-8 w-8 rounded-lg bg-white text-lg font-bold shadow-sm disabled:opacity-40"
        aria-label="인원 늘리기"
      >
        +
      </button>
    </div>
  );
}

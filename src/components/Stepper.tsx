"use client";

export function Stepper({
  value,
  min,
  max,
  onChange,
  unit = "명",
}: {
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
  /** 숫자 뒤 단위 (기본 "명", 짐은 "개") */
  unit?: string;
}) {
  return (
    <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        className="h-8 w-8 rounded-lg bg-white text-lg font-bold shadow-sm disabled:opacity-40"
        aria-label={`${unit === "명" ? "인원" : "개수"} 줄이기`}
      >
        −
      </button>
      <span className="w-10 text-center text-sm font-bold">{value}
        {unit}
      </span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        className="h-8 w-8 rounded-lg bg-white text-lg font-bold shadow-sm disabled:opacity-40"
        aria-label={`${unit === "명" ? "인원" : "개수"} 늘리기`}
      >
        +
      </button>
    </div>
  );
}

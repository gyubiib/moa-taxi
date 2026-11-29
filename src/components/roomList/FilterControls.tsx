"use client";
// 2번 파트: "가까운" 거리 선택 / "맞춤" 필터 설정
import { useState } from "react";
import type { Currency } from "@/lib/regions";
import {
  activeFilterCount,
  DEFAULT_CUSTOM_FILTER,
  NEAR_RADIUS_OPTIONS,
  TIME_SLOTS,
  type CustomFilter,
  type NearOptions,
} from "@/lib/roomList";

const CURRENCY_SUFFIX: Record<Currency, string> = { KRW: "원", JPY: "엔", VND: "동", THB: "바트" };

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition ${
        on ? "bg-indigo-600 text-white ring-indigo-600" : "bg-white text-slate-600 ring-slate-200"
      }`}
    >
      {children}
    </button>
  );
}

/* ---------- 가까운 ---------- */

export function NearControls({ value, onChange }: { value: NearOptions; onChange: (v: NearOptions) => void }) {
  const row = (label: string, dot: string, key: keyof NearOptions) => (
    <div>
      <p className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
        <span className={`h-2 w-2 rounded-full ${dot}`} />
        {label}
      </p>
      <div className="mt-1.5 flex gap-1.5 overflow-x-auto pb-1">
        {NEAR_RADIUS_OPTIONS.map((km) => (
          <Chip key={km} on={value[key] === km} onClick={() => onChange({ ...value, [key]: km })}>
            {km}km 이내
          </Chip>
        ))}
      </div>
    </div>
  );
  return (
    <div className="space-y-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      {row("내 출발지 ↔ 방 출발지", "bg-blue-600", "originKm")}
      {row("내 도착지 ↔ 방 도착지", "bg-rose-600", "destKm")}
      <p className="text-[11px] text-slate-400">직선거리 기준이에요. 두 거리를 더해 가까운 방부터 보여 줘요.</p>
    </div>
  );
}

/* ---------- 맞춤 ---------- */

interface CustomProps {
  value: CustomFilter;
  onChange: (v: CustomFilter) => void;
  teamSize: number;
  currency: Currency | null; // 지역이 하나로 정해졌을 때만 요금 상한을 받는다
}

export function CustomFilterPanel({ value, onChange, teamSize, currency }: CustomProps) {
  const [open, setOpen] = useState(true);
  const set = <K extends keyof CustomFilter>(k: K, v: CustomFilter[K]) => onChange({ ...value, [k]: v });
  const count = activeFilterCount(value);

  return (
    <div className="rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between px-4 py-3">
        <span className="text-sm font-bold">
          ⚙️ 내 맞춤 필터
          {count > 0 && <span className="ml-1.5 rounded-full bg-indigo-100 px-1.5 py-0.5 text-[11px] text-indigo-700">{count}개 변경</span>}
        </span>
        <span className="text-xs text-slate-400">{open ? "접기 ▲" : "펼치기 ▼"}</span>
      </button>

      {open && (
        <div className="space-y-4 border-t border-slate-100 px-4 pb-4 pt-3">
          {/* 인원 */}
          <section>
            <p className="text-xs font-bold text-slate-600">인원</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <Chip on={value.fitsMyTeam} onClick={() => set("fitsMyTeam", !value.fitsMyTeam)}>
                우리 팀 {teamSize}명 자리 있는 방
              </Chip>
              <Chip on={value.recruitingOnly} onClick={() => set("recruitingOnly", !value.recruitingOnly)}>
                모집 중만
              </Chip>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">지금 탄 인원</p>
            <div className="mt-1 flex gap-1.5 overflow-x-auto pb-1">
              <Chip on={value.maxOccupied === null} onClick={() => set("maxOccupied", null)}>
                제한 없음
              </Chip>
              {[1, 2, 3, 4, 5].map((n) => (
                <Chip key={n} on={value.maxOccupied === n} onClick={() => set("maxOccupied", n)}>
                  {n}명 이하
                </Chip>
              ))}
            </div>
          </section>

          {/* 장소 */}
          <section>
            <p className="text-xs font-bold text-slate-600">장소 (이름에 포함된 글자)</p>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <input
                value={value.originKeyword}
                onChange={(e) => set("originKeyword", e.target.value)}
                placeholder="출발지 예: 공항"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
              />
              <input
                value={value.destKeyword}
                onChange={(e) => set("destKeyword", e.target.value)}
                placeholder="도착지 예: 해수욕장"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-rose-500"
              />
            </div>
          </section>

          {/* 출발 시간대 */}
          <section>
            <p className="text-xs font-bold text-slate-600">출발 시간대</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {TIME_SLOTS.map((s) => {
                const on = value.timeSlots.includes(s.id);
                return (
                  <Chip
                    key={s.id}
                    on={on}
                    onClick={() => set("timeSlots", on ? value.timeSlots.filter((x) => x !== s.id) : [...value.timeSlots, s.id])}
                  >
                    {s.label}
                  </Chip>
                );
              })}
            </div>
          </section>

          {/* 요금 */}
          {currency && (
            <section>
              <p className="text-xs font-bold text-slate-600">우리 팀 부담액 상한</p>
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={value.maxTeamPay ?? ""}
                  onChange={(e) => set("maxTeamPay", e.target.value === "" ? null : Math.max(0, Number(e.target.value)))}
                  placeholder="제한 없음"
                  className="w-36 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
                <span className="text-sm text-slate-500">{CURRENCY_SUFFIX[currency]} 이하</span>
              </div>
            </section>
          )}

          {/* 신뢰 */}
          <section>
            <p className="text-xs font-bold text-slate-600">방장</p>
            <div className="mt-1.5">
              <Chip on={value.trustedHostOnly} onClick={() => set("trustedHostOnly", !value.trustedHostOnly)}>
                ⏰ 약속 지킴률 90% 이상
              </Chip>
            </div>
          </section>

          <button type="button" onClick={() => onChange(DEFAULT_CUSTOM_FILTER)} className="text-xs font-semibold text-slate-400 underline">
            필터 초기화
          </button>
        </div>
      )}
    </div>
  );
}

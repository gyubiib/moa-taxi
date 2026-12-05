"use client";
// 1번 메인: 우리 팀 성별 인원 · 선호 합승 · 짐 입력
import { Stepper } from "@/components/Stepper";
import { GENDER_PREFS, LUGGAGE_MAX, prefAllowedFor, type GenderPref } from "@/lib/companion";
import { SERVICE_CONFIG } from "@/lib/regions";

export interface TeamValue {
  maleCount: number;
  femaleCount: number;
  genderPref: GenderPref;
  luggageLarge: number;
  luggageSmall: number;
}

export function TeamFields({ value, onChange }: { value: TeamValue; onChange: (patch: Partial<TeamValue>) => void }) {
  const cap = SERVICE_CONFIG.vehicleCapacity;
  const total = value.maleCount + value.femaleCount;

  /** 인원을 바꿨는데 지금 선호를 고를 수 없게 되면 "남녀 같이"로 되돌린다 */
  function setCounts(patch: Pick<Partial<TeamValue>, "maleCount" | "femaleCount">) {
    const next = { ...value, ...patch };
    onChange(prefAllowedFor(next.genderPref, next) ? patch : { ...patch, genderPref: "ANY" });
  }

  return (
    <div className="mt-4 space-y-4 border-t border-slate-100 pt-4">
      {/* 성별 인원 */}
      <div>
        <div className="flex items-baseline justify-between">
          <p className="text-xs font-bold text-slate-500">우리 팀 인원</p>
          <p className={`text-[11px] ${total === 0 ? "font-semibold text-rose-500" : "text-slate-400"}`}>
            {total === 0 ? "남·여 인원을 입력해 주세요" : `본인 포함 총 ${total}명 · 벤티 최대 ${cap}명`}
          </p>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <div className="flex items-center justify-between rounded-xl bg-blue-50/60 py-1 pl-3 pr-1">
            <span className="text-sm font-semibold text-blue-700">남</span>
            <Stepper value={value.maleCount} min={0} max={cap - value.femaleCount} onChange={(n) => setCounts({ maleCount: n })} />
          </div>
          <div className="flex items-center justify-between rounded-xl bg-rose-50/60 py-1 pl-3 pr-1">
            <span className="text-sm font-semibold text-rose-600">여</span>
            <Stepper value={value.femaleCount} min={0} max={cap - value.maleCount} onChange={(n) => setCounts({ femaleCount: n })} />
          </div>
        </div>
      </div>

      {/* 선호 합승 */}
      <div>
        <p className="text-xs font-bold text-slate-500">선호하는 합승</p>
        <div className="mt-2 grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="선호하는 합승">
          {GENDER_PREFS.map((p) => {
            const allowed = prefAllowedFor(p.id, value);
            const on = value.genderPref === p.id;
            return (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={!allowed}
                onClick={() => onChange({ genderPref: p.id })}
                className={`rounded-xl px-2 py-2.5 text-xs font-bold transition disabled:opacity-35 ${
                  on ? "bg-indigo-600 text-white shadow-sm" : "bg-slate-100 text-slate-600"
                }`}
              >
                {p.icon} {p.label}
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-[11px] text-slate-400">
          {value.genderPref === "ANY"
            ? "성별 상관없이 맞는 방을 찾아요."
            : `차에 탄 사람이 모두 ${value.genderPref === "MALE_ONLY" ? "남자" : "여자"}인 방만 찾고, 이후에도 같은 조건의 팀만 들어올 수 있어요.`}
        </p>
      </div>

      {/* 짐 */}
      <div>
        <p className="text-xs font-bold text-slate-500">🧳 짐</p>
        <div className="mt-2 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-700">
              큰 캐리어 <span className="text-[11px] text-slate-400">(24인치 이상)</span>
            </span>
            <Stepper unit="개" value={value.luggageLarge} min={0} max={LUGGAGE_MAX} onChange={(n) => onChange({ luggageLarge: n })} />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-700">
              작은 캐리어·배낭 <span className="text-[11px] text-slate-400">(기내용)</span>
            </span>
            <Stepper unit="개" value={value.luggageSmall} min={0} max={LUGGAGE_MAX} onChange={(n) => onChange({ luggageSmall: n })} />
          </div>
        </div>
      </div>
    </div>
  );
}

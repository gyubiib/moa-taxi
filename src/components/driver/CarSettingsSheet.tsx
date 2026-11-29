"use client";
// 4번 파트: 차 설정 — 차종·차량번호·인승, 운행 지역(나라 → 도시 → 구)
import { useState } from "react";
import { api, errorMessage } from "@/lib/client";
import { checkCarModel, checkCarNumber, passengerSeats, type DriverSettingsDto } from "@/lib/driver";
import { COUNTRIES, findCity } from "@/lib/driverAreas";
import { SeatStepper } from "./SeatStepper";

interface Props {
  settings: DriverSettingsDto;
  onClose: () => void;
  onSaved: (s: DriverSettingsDto) => void;
}

export function CarSettingsSheet({ settings, onClose, onSaved }: Props) {
  const initialCity = findCity(settings.serviceCity);
  const [carModel, setCarModel] = useState(settings.carModel ?? "");
  const [carNumber, setCarNumber] = useState(settings.carNumber ?? "");
  const [seatCount, setSeatCount] = useState(settings.seatCount ?? 7);
  const [countryId, setCountryId] = useState(initialCity?.country.id ?? "");
  const [cityId, setCityId] = useState(settings.serviceCity ?? "");
  const [districtId, setDistrictId] = useState(settings.serviceDistrict ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const country = COUNTRIES.find((c) => c.id === countryId);
  const city = country?.cities.find((c) => c.id === cityId);

  async function save() {
    const err = checkCarModel(carModel) ?? checkCarNumber(carNumber);
    if (err) {
      setError(err);
      return;
    }
    setSaving(true);
    setError("");
    try {
      const { settings: saved } = await api<{ settings: DriverSettingsDto }>("/api/driver/settings", {
        method: "PATCH",
        body: JSON.stringify({
          carModel,
          carNumber,
          seatCount,
          serviceCity: cityId || null,
          serviceDistrict: districtId || null,
        }),
      });
      onSaved(saved);
    } catch (e) {
      setError(errorMessage(e));
      setSaving(false);
    }
  }

  const select = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold";

  return (
    <div className="fixed inset-0 z-[1500] mx-auto flex max-w-[430px] flex-col justify-end bg-slate-900/40" onClick={onClose}>
      <div className="max-h-[92dvh] overflow-y-auto rounded-t-3xl bg-white p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200" />
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">🚗 차 설정</h2>
          <button onClick={onClose} className="rounded-lg px-2 py-1 text-slate-400" aria-label="닫기">
            ✕
          </button>
        </div>

        {/* 차량 */}
        <p className="mt-4 text-xs font-bold text-slate-500">차량 정보</p>
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          <input value={carModel} onChange={(e) => setCarModel(e.target.value)} placeholder="차종 (예: 스타리아)" maxLength={30} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
          <input value={carNumber} onChange={(e) => setCarNumber(e.target.value)} placeholder="서울 12바 3456" maxLength={20} className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
        </div>
        <div className="mt-3 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold">몇 인승인가요?</p>
            <p className="text-[11px] text-slate-400">운전석 포함 · 승객 최대 {passengerSeats(seatCount)}명까지 태울 수 있어요</p>
          </div>
          <SeatStepper value={seatCount} onChange={setSeatCount} />
        </div>

        {/* 운행 지역 */}
        <p className="mt-5 text-xs font-bold text-slate-500">운행 지역</p>
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          <select
            value={countryId}
            onChange={(e) => {
              setCountryId(e.target.value);
              setCityId("");
              setDistrictId("");
            }}
            className={select}
            aria-label="나라"
          >
            <option value="">전체 나라</option>
            {COUNTRIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={cityId}
            onChange={(e) => {
              setCityId(e.target.value);
              setDistrictId("");
            }}
            disabled={!country}
            className={`${select} disabled:bg-slate-50 disabled:text-slate-400`}
            aria-label="도시"
          >
            <option value="">{country ? "도시 선택" : "나라를 먼저 선택"}</option>
            {country?.cities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        {country && !cityId && <p className="mt-1.5 text-[11px] text-amber-600">도시를 선택해야 저장돼요. 도시를 고르지 않으면 모든 지역의 방이 보여요.</p>}

        {city && (
          <>
            <p className="mt-3 text-[11px] text-slate-500">구 선택 · 도시 전체를 다니시면 &apos;전체&apos;를 고르세요</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <DistrictChip on={!districtId} onClick={() => setDistrictId("")}>
                전체
              </DistrictChip>
              {city.districts.map((dist) => (
                <DistrictChip key={dist.id} on={districtId === dist.id} onClick={() => setDistrictId(dist.id)}>
                  {dist.name}
                </DistrictChip>
              ))}
            </div>
            {city.districts.length === 0 && <p className="mt-1 text-[11px] text-slate-400">이 도시는 구 구분 없이 전체로 운행해요.</p>}
          </>
        )}

        {error && <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">{error}</p>}

        <button
          onClick={save}
          disabled={saving || (!!country && !cityId)}
          className="mt-5 w-full rounded-xl bg-indigo-600 py-3.5 text-sm font-bold text-white active:bg-indigo-700 disabled:opacity-50"
        >
          {saving ? "저장하는 중…" : "저장하기"}
        </button>
      </div>
    </div>
  );
}

export function DistrictChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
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

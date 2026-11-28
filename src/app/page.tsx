"use client";
// ───────────────────────────────────────────────
// 1번 파트: 메인 페이지 (출발지·도착지·출발 시간 입력 + 지도 + 동승 찾기)
// 출발지·도착지는 지도에서 누르거나 이름으로 검색해 고른다. 지역(요금·통화)은 위치로 자동 판단.
// ───────────────────────────────────────────────
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import MapView, { type MapMarker } from "@/components/MapView";
import { PlaceSearchField, type PickedPlace } from "@/components/PlaceSearchField";
import { Stepper } from "@/components/Stepper";
import { StatusBadge, toast, TrustBadge, useTick } from "@/components/ui";
import { logout, useMe } from "@/components/useMe";
import { api, formatDateTime, relativeDeparture, toDateInput, toTimeInput } from "@/lib/client";
import { calculateFare, estimateRoadKm, formatMoney } from "@/lib/fare";
import { DEFAULT_MAP_VIEW, resolveRegion, resolveTripRegion, SERVICE_CONFIG } from "@/lib/regions";
import type { RoomSummaryDto } from "@/lib/types";

const FORM_KEY = "moa:search-form:v2";
const MAP_PICK_NAME = "지도에서 선택한 위치";

type Field = "origin" | "dest";

interface FormState {
  origin: PickedPlace | null;
  dest: PickedPlace | null;
  date: string;
  time: string;
  teamSize: number;
}

function defaultForm(): FormState {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(Math.ceil(d.getMinutes() / 10) * 10, 0, 0);
  return { origin: null, dest: null, date: toDateInput(d), time: toTimeInput(d), teamSize: 1 };
}

function isPlace(v: unknown): v is PickedPlace {
  const p = v as PickedPlace;
  return !!p && typeof p.name === "string" && Number.isFinite(p.lat) && Number.isFinite(p.lng);
}

export default function MainPage() {
  const router = useRouter();
  const me = useMe();
  useTick();
  const [form, setForm] = useState<FormState>(defaultForm);
  const [active, setActive] = useState<Field>("origin");
  // 지도 클릭·위치 이름 갱신처럼 바깥에서 값이 바뀌면 입력 칸을 새로 그리기 위한 번호
  const [versions, setVersions] = useState({ origin: 0, dest: 0 });
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");
  const [myRooms, setMyRooms] = useState<RoomSummaryDto[] | null>(null);
  const formRef = useRef(form);
  useEffect(() => {
    formRef.current = form;
  }, [form]);

  // 이전에 입력하던 값 복원
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(FORM_KEY) ?? "null") as Partial<FormState> | null;
      if (saved) {
        const restored: Partial<FormState> = {};
        if (isPlace(saved.origin)) restored.origin = saved.origin;
        if (isPlace(saved.dest)) restored.dest = saved.dest;
        if (typeof saved.date === "string" && saved.date) restored.date = saved.date;
        if (typeof saved.time === "string" && saved.time) restored.time = saved.time;
        if (Number.isInteger(saved.teamSize)) restored.teamSize = Math.min(Math.max(saved.teamSize!, 1), SERVICE_CONFIG.vehicleCapacity);
        // 서버 렌더링 결과와 어긋나지 않도록 마운트 후에 복원한다
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setForm((f) => ({ ...f, ...restored }));
        setVersions((v) => ({ origin: v.origin + 1, dest: v.dest + 1 }));
        if (restored.origin && !restored.dest) setActive("dest");
      }
    } catch {
      /* 저장소를 못 쓰면 기본값 사용 */
    }
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(FORM_KEY, JSON.stringify(form));
    } catch {
      /* 무시 */
    }
  }, [form]);

  useEffect(() => {
    if (!me) return;
    api<{ rooms: RoomSummaryDto[] }>("/api/rooms/mine")
      .then((r) => setMyRooms(r.rooms))
      .catch(() => setMyRooms([]));
  }, [me]);

  function update(patch: Partial<FormState>) {
    setError("");
    setForm((f) => ({ ...f, ...patch }));
  }

  const bump = (field: Field) => setVersions((v) => ({ ...v, [field]: v[field] + 1 }));

  /** 위치를 정하고, 출발지를 정했으면 다음은 도착지 차례 */
  function setPoint(field: Field, p: PickedPlace, refreshInput = true) {
    update(field === "origin" ? { origin: p } : { dest: p });
    if (refreshInput) bump(field);
    if (field === "origin" && !formRef.current.dest) setActive("dest");
  }

  /** 지도에서 고른 좌표의 이름을 찾아 채운다 (실패하면 "지도에서 선택한 위치" 그대로) */
  async function fillName(field: Field, lat: number, lng: number) {
    try {
      const { place } = await api<{ place: PickedPlace | null }>(`/api/geocode/reverse?lat=${lat}&lng=${lng}`);
      const cur = formRef.current[field];
      if (place && cur && cur.lat === lat && cur.lng === lng) {
        update(field === "origin" ? { origin: place } : { dest: place });
        bump(field);
      }
    } catch {
      /* 이름이 없어도 좌표로 진행 가능 */
    }
  }

  function onMapClick(lat: number, lng: number) {
    const field = active;
    setPoint(field, { name: MAP_PICK_NAME, lat, lng });
    fillName(field, lat, lng);
  }

  function swap() {
    update({ origin: form.dest, dest: form.origin });
    setVersions((v) => ({ origin: v.origin + 1, dest: v.dest + 1 }));
  }

  function useMyLocation() {
    if (!("geolocation" in navigator)) {
      toast("이 브라우저는 위치 기능을 지원하지 않아요.", "error");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const { latitude: lat, longitude: lng } = pos.coords;
        setPoint("origin", { name: "내 현재 위치", lat, lng });
        fillName("origin", lat, lng);
      },
      (err) => {
        setLocating(false);
        toast(
          err.code === err.PERMISSION_DENIED
            ? "위치 권한이 거부되었어요. 지도에서 직접 선택해 주세요."
            : "현재 위치를 가져오지 못했어요. 지도에서 직접 선택하거나 검색해 주세요.",
          "error",
        );
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  const trip = form.origin && form.dest ? resolveTripRegion(form.origin, form.dest) : null;
  const originRegion = form.origin ? resolveRegion(form.origin.lat, form.origin.lng) : null;
  const region = trip?.ok ? trip.region : originRegion;
  const distanceKm = form.origin && form.dest ? estimateRoadKm(form.origin.lat, form.origin.lng, form.dest.lat, form.dest.lng) : null;

  const estimate = useMemo(() => {
    if (!trip?.ok || distanceKm === null || distanceKm < 0.5) return null;
    return calculateFare({
      config: trip.region.fare,
      distanceKm,
      totalPeople: SERVICE_CONFIG.vehicleCapacity,
      teamSize: form.teamSize,
    });
  }, [trip, distanceKm, form.teamSize]);

  const markers = useMemo<MapMarker[]>(() => {
    const list: MapMarker[] = [];
    if (form.origin) list.push({ ...form.origin, kind: "origin", label: `출발: ${form.origin.name}` });
    if (form.dest) list.push({ ...form.dest, kind: "dest", label: `도착: ${form.dest.name}` });
    return list;
  }, [form.origin, form.dest]);

  const fitKey = `${form.origin?.lat},${form.origin?.lng}|${form.dest?.lat},${form.dest?.lng}`;

  function validate(): string | null {
    if (!form.origin) return "출발지를 검색하거나 지도에서 선택해 주세요.";
    if (!form.dest) return "도착지를 검색하거나 지도에서 선택해 주세요.";
    if (trip && !trip.ok) return trip.error;
    if (distanceKm !== null && distanceKm < 0.5) return "출발지와 도착지가 너무 가까워요.";
    if (!form.date || !form.time) return "출발 날짜와 시간을 선택해 주세요.";
    const departAt = new Date(`${form.date}T${form.time}`);
    if (Number.isNaN(departAt.getTime())) return "출발 시간이 올바르지 않아요.";
    if (departAt.getTime() < Date.now() - 5 * 60 * 1000) return "출발 시간은 지금 이후로 선택해 주세요.";
    if (departAt.getTime() > Date.now() + 30 * 24 * 60 * 60 * 1000) return "30일 이내 일정만 등록할 수 있어요.";
    return null;
  }

  function findRide() {
    const v = validate();
    if (v || !trip?.ok) {
      setError(v ?? "출발지와 도착지를 확인해 주세요.");
      return;
    }
    const departAt = new Date(`${form.date}T${form.time}`);
    const q = new URLSearchParams({
      region: trip.region.id,
      oName: form.origin!.name,
      oLat: String(form.origin!.lat),
      oLng: String(form.origin!.lng),
      dName: form.dest!.name,
      dLat: String(form.dest!.lat),
      dLng: String(form.dest!.lng),
      time: departAt.toISOString(),
      size: String(form.teamSize),
    });
    router.push(`/rooms?${q.toString()}`);
  }

  const isDriver = me?.role === "DRIVER";

  return (
    <main className="flex flex-1 flex-col pb-28">
      {/* 헤더 */}
      <header className="sticky top-0 z-[1100] flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-2">
          <span className="text-xl">🚐</span>
          <span className="text-lg font-black tracking-tight text-indigo-700">MOA TAXI</span>
        </div>
        {me && (
          <div className="flex items-center gap-2 text-sm">
            <span className="font-semibold">{me.name}</span>
            <TrustBadge trust={me.trust} driver={isDriver} />
            <button onClick={logout} className="rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-slate-100">
              로그아웃
            </button>
          </div>
        )}
      </header>

      {isDriver ? (
        <section className="m-4 rounded-2xl bg-white p-5 shadow-sm">
          <p className="text-lg font-bold">기사님, 안녕하세요 👋</p>
          <p className="mt-1 text-sm text-slate-600">
            {me.carModel} · {me.carNumber}
          </p>
          <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
            🚧 미배정 방 수락·운행 관리 화면은 4번 파트(기사님 페이지)에서 제공돼요. 아래에서 배정된 방의 채팅에 들어갈 수 있어요.
          </p>
        </section>
      ) : (
        <>
          <section className="px-4 pt-4">
            <h1 className="text-[22px] font-extrabold leading-snug">
              어디로 떠나세요?
              <br />
              <span className="text-indigo-600">같은 방향 여행자</span>와 함께 타요
            </h1>
          </section>

          {/* 지도 */}
          <section className="mx-4 mt-3 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
            <div className="flex items-center justify-between gap-2 bg-slate-50 px-3 py-2 text-xs">
              <span className="font-medium text-slate-600">
                👆 지도를 눌러 <b className={active === "origin" ? "text-blue-600" : "text-rose-600"}>{active === "origin" ? "출발지" : "도착지"}</b>를
                지정하세요
              </span>
              {region && (
                <span className={`shrink-0 rounded px-1.5 py-0.5 font-bold ${region.overseas ? "bg-sky-100 text-sky-700" : "bg-slate-200 text-slate-600"}`}>
                  {region.overseas ? "🌏" : "🇰🇷"} {region.name} · {region.fare.currency}
                </span>
              )}
            </div>
            <MapView
              className="h-64"
              center={DEFAULT_MAP_VIEW.center}
              zoom={DEFAULT_MAP_VIEW.zoom}
              markers={markers}
              route={form.origin && form.dest ? [[form.origin.lat, form.origin.lng], [form.dest.lat, form.dest.lng]] : null}
              fitKey={fitKey}
              onMapClick={onMapClick}
            />
          </section>

          {/* 입력 폼 */}
          <section className="relative z-[1050] mx-4 mt-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
            <div className="relative flex flex-col gap-2">
              <PlaceSearchField
                key={`origin-${versions.origin}`}
                kind="origin"
                active={active === "origin"}
                value={form.origin}
                onActivate={() => setActive("origin")}
                onPick={(p) => setPoint("origin", p)}
                onClear={() => update({ origin: null })}
              />
              <PlaceSearchField
                key={`dest-${versions.dest}`}
                kind="dest"
                active={active === "dest"}
                value={form.dest}
                onActivate={() => setActive("dest")}
                onPick={(p) => setPoint("dest", p)}
                onClear={() => update({ dest: null })}
              />
              <button
                onClick={swap}
                aria-label="출발지와 도착지 바꾸기"
                className="absolute right-[-6px] top-[22px] z-10 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm"
              >
                ⇅
              </button>
            </div>
            <button onClick={useMyLocation} disabled={locating} className="mt-2 text-xs font-semibold text-blue-600 disabled:opacity-50">
              {locating ? "현재 위치 찾는 중…" : "📍 내 현재 위치를 출발지로"}
            </button>
            {trip && !trip.ok && <p className="mt-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-600">{trip.error}</p>}

            <div className="mt-4 grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-bold text-slate-500">출발 날짜</span>
                <input
                  type="date"
                  value={form.date}
                  min={toDateInput(new Date())}
                  onChange={(e) => update({ date: e.target.value })}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-bold text-slate-500">출발 시간</span>
                <input
                  type="time"
                  value={form.time}
                  step={600}
                  onChange={(e) => update({ time: e.target.value })}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                />
              </label>
            </div>

            <div className="mt-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-500">우리 팀 인원</p>
                <p className="text-[11px] text-slate-400">본인 포함 · 벤티 최대 {SERVICE_CONFIG.vehicleCapacity}명</p>
              </div>
              <Stepper value={form.teamSize} min={1} max={SERVICE_CONFIG.vehicleCapacity} onChange={(n) => update({ teamSize: n })} />
            </div>
          </section>

          {/* 예상 요금 */}
          {estimate && distanceKm !== null && trip?.ok && (
            <section className="mx-4 mt-3 rounded-2xl bg-indigo-50 p-4 ring-1 ring-indigo-100">
              <p className="text-xs font-bold text-indigo-900">
                예상 요금 · 약 {distanceKm}km · {trip.region.name} 요금 기준
              </p>
              <div className="mt-2 flex items-end justify-between">
                <div>
                  <p className="text-[11px] text-slate-500">혼자 택시 탈 때</p>
                  <p className="text-sm font-semibold text-slate-500 line-through">{formatMoney(estimate.original, estimate.currency)}</p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-indigo-700">
                    {SERVICE_CONFIG.vehicleCapacity}명이 모이면 우리 팀({form.teamSize}명)
                  </p>
                  <p className="text-xl font-extrabold text-indigo-700">{formatMoney(estimate.teamPay, estimate.currency)}</p>
                  {trip.region.overseas && <p className="text-[11px] text-slate-500">≈ {formatMoney(estimate.krw.teamPay, "KRW")}</p>}
                </div>
              </div>
              {estimate.savings > 0 && (
                <p className="mt-2 text-xs font-semibold text-emerald-700">
                  최대 {formatMoney(estimate.savings, estimate.currency)}
                  {trip.region.overseas && ` (≈ ${formatMoney(estimate.krw.savings, "KRW")})`} 절약할 수 있어요
                </p>
              )}
            </section>
          )}

          {error && <p className="mx-4 mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-600">{error}</p>}
        </>
      )}

      {/* 참여 중인 방 */}
      <section className="mx-4 mt-6">
        <h2 className="mb-2 text-sm font-bold text-slate-700">{isDriver ? "배정된 방" : "참여 중인 방"}</h2>
        {myRooms === null ? (
          <p className="text-xs text-slate-400">불러오는 중…</p>
        ) : myRooms.length === 0 ? (
          <p className="rounded-xl bg-white p-4 text-center text-xs text-slate-400 ring-1 ring-slate-200">
            {isDriver ? "배정된 방이 없어요." : "아직 참여 중인 방이 없어요. 동승을 찾아보세요!"}
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {myRooms.map((r) => (
              <li key={r.id}>
                <Link href={`/rooms/${r.id}`} className="block rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200 active:bg-slate-50">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-400">
                      {r.overseas ? "🌏" : "🇰🇷"} {r.regionName}
                    </span>
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="mt-1 truncate text-sm font-bold">
                    {r.originName} → {r.destName}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {formatDateTime(r.departAt)} · {r.occupied}/{r.capacity}명 · {relativeDeparture(r.departAt)}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 하단 고정 버튼 */}
      {!isDriver && (
        <div className="fixed inset-x-0 bottom-0 z-[1000] mx-auto max-w-[430px] bg-gradient-to-t from-slate-50 via-slate-50 to-transparent px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-6">
          <button
            onClick={findRide}
            className="w-full rounded-2xl bg-indigo-600 py-4 text-base font-extrabold text-white shadow-lg shadow-indigo-300 transition active:scale-[0.99]"
          >
            🔍 동승 찾기
          </button>
        </div>
      )}
    </main>
  );
}

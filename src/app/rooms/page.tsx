"use client";
// ───────────────────────────────────────────────
// 2번 파트: 동승방 목록
//   탭: 전체 / 가까운(내 출발지·도착지와의 거리 선택) / 맞춤(인원·장소·시간대·요금·방장 필터)
//   방 카드: 출발 시간 · 출발지/도착지 · 예상 도착(시간대별 교통 반영) · 인원 · 모집 상태 · 요금 · 참여/채팅
//   오른쪽 아래 "+ 등록하기"로 새 방 만들기
//
//   받는 쿼리(1번 메인에서): region, oName, oLat, oLng, dName, dLat, dLng, time(ISO), size
//   사용하는 API: GET /api/rooms/browse(2번 전용), POST /api/rooms, POST /api/rooms/{id}/join
//   채팅: 참여한 방만 /rooms/{id}(3번 화면)로 이동
// ───────────────────────────────────────────────
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { CreateRoomSheet } from "@/components/roomList/CreateRoomSheet";
import { CustomFilterPanel, NearControls } from "@/components/roomList/FilterControls";
import { RoomCard } from "@/components/roomList/RoomCard";
import type { PickedPlace } from "@/components/PlaceSearchField";
import { Stepper } from "@/components/Stepper";
import { Spinner, toast, useTick } from "@/components/ui";
import { useMe } from "@/components/useMe";
import { api, errorMessage, formatDateTime } from "@/lib/client";
import { formatMoney } from "@/lib/fare";
import { getRegion, REGIONS, resolveRegion, SERVICE_CONFIG } from "@/lib/regions";
import {
  DEFAULT_CUSTOM_FILTER,
  filterCustom,
  filterNear,
  tripDistances,
  type BrowseRoomDto,
  type CustomFilter,
  type MyTrip,
  type NearOptions,
} from "@/lib/roomList";

type Tab = "all" | "near" | "custom";
const TABS: { id: Tab; label: string }[] = [
  { id: "all", label: "전체" },
  { id: "near", label: "가까운" },
  { id: "custom", label: "맞춤" },
];

const REFRESH_MS = 15000;

function num(v: string | null) {
  if (v === null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function RoomsInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const me = useMe();
  useTick();

  /* ---------- 1번에서 넘어온 내 여정 ---------- */
  const origin: PickedPlace | null = useMemo(() => {
    const lat = num(sp.get("oLat"));
    const lng = num(sp.get("oLng"));
    return lat !== null && lng !== null ? { name: sp.get("oName") || "내 출발지", lat, lng } : null;
  }, [sp]);
  const dest: PickedPlace | null = useMemo(() => {
    const lat = num(sp.get("dLat"));
    const lng = num(sp.get("dLng"));
    return lat !== null && lng !== null ? { name: sp.get("dName") || "내 도착지", lat, lng } : null;
  }, [sp]);
  const myTrip: MyTrip | null = useMemo(
    () => (origin && dest ? { originLat: origin.lat, originLng: origin.lng, destLat: dest.lat, destLng: dest.lng } : null),
    [origin, dest],
  );
  const timeParam = sp.get("time");
  const myTime = timeParam && !Number.isNaN(new Date(timeParam).getTime()) ? new Date(timeParam) : null;

  const initialRegion = (() => {
    const q = sp.get("region");
    if (q && getRegion(q)) return q;
    if (origin) return resolveRegion(origin.lat, origin.lng)?.id ?? "";
    return "";
  })();

  /* ---------- 상태 ---------- */
  const [regionId, setRegionId] = useState(initialRegion);
  const [teamSize, setTeamSize] = useState(() => Math.min(SERVICE_CONFIG.vehicleCapacity, Math.max(1, Math.floor(Number(sp.get("size")) || 1))));
  const [tab, setTab] = useState<Tab>("all");
  const [near, setNear] = useState<NearOptions>({ originKm: 3, destKm: 3 });
  const [custom, setCustom] = useState<CustomFilter>(DEFAULT_CUSTOM_FILTER);
  const [rooms, setRooms] = useState<BrowseRoomDto[] | null>(null);
  const [error, setError] = useState("");
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const region = getRegion(regionId);
  const isDriver = me?.role === "DRIVER";

  const load = useCallback(() => {
    const q = new URLSearchParams({ size: String(teamSize) });
    if (regionId) q.set("region", regionId);
    return api<{ rooms: BrowseRoomDto[] }>(`/api/rooms/browse?${q.toString()}`)
      .then((r) => {
        setRooms(r.rooms);
        setError("");
      })
      .catch((e) => setError(errorMessage(e)));
  }, [regionId, teamSize]);

  // 처음, 지역·인원이 바뀔 때, 그리고 15초마다(화면이 보일 때만) 새로 불러온다
  useEffect(() => {
    load();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, REFRESH_MS);
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  function changeRegion(id: string) {
    setRegionId(id);
    setRooms(null);
    const q = new URLSearchParams(sp.toString());
    if (id) q.set("region", id);
    else q.delete("region");
    router.replace(`/rooms?${q.toString()}`, { scroll: false });
  }

  /* ---------- 탭별 목록 ---------- */
  const list = useMemo(() => {
    if (!rooms) return [];
    if (tab === "near") {
      if (!myTrip) return [];
      return filterNear(rooms, myTrip, near).map((r) => ({ room: r.room, distances: { originKm: r.originKm, destKm: r.destKm } }));
    }
    const base = tab === "custom" ? filterCustom(rooms, custom) : rooms;
    return base.map((room) => ({ room, distances: myTrip ? tripDistances(room, myTrip) : undefined }));
  }, [rooms, tab, myTrip, near, custom]);

  /* ---------- 동작 ---------- */
  async function join(room: BrowseRoomDto) {
    if (joiningId) return;
    const ok = window.confirm(
      `이 방에 참여할까요?\n\n${room.originName} → ${room.destName}\n${formatDateTime(room.departAt)}\n` +
        `우리 팀 ${room.teamSize}명 · 1인당 ${formatMoney(room.fare.perPerson, room.fare.currency)} (팀 ${formatMoney(room.fare.teamPay, room.fare.currency)})\n\n` +
        `인원이 더 모이면 1인당 금액은 줄어들어요.`,
    );
    if (!ok) return;
    setJoiningId(room.id);
    try {
      await api(`/api/rooms/${room.id}/join`, { method: "POST", body: JSON.stringify({ teamSize: room.teamSize }) });
      toast("방에 참여했어요! 이제 💬 채팅으로 동승자와 이야기할 수 있어요.");
      await load();
    } catch (e) {
      toast(errorMessage(e), "error");
      await load();
    } finally {
      setJoiningId(null);
    }
  }

  function chat(room: BrowseRoomDto) {
    if (!room.isMember) {
      toast("채팅은 방에 참여한 사람만 할 수 있어요. 먼저 '참여'를 눌러 주세요.", "error");
      return;
    }
    router.push(`/rooms/${room.id}`);
  }

  /* ---------- 화면 ---------- */
  const emptyText =
    tab === "near"
      ? "선택한 거리 안에 있는 방이 없어요. 거리를 넓히거나 새 방을 등록해 보세요."
      : tab === "custom"
        ? "필터에 맞는 방이 없어요. 필터를 바꾸거나 새 방을 등록해 보세요."
        : "아직 등록된 방이 없어요. 첫 방을 등록해 보세요!";

  return (
    <main className="flex flex-1 flex-col pb-28">
      {/* 헤더 */}
      <header className="sticky top-0 z-[1000] border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="flex items-center gap-2 px-2 py-3">
          <Link href="/" className="rounded-lg px-2 py-1 text-xl" aria-label="뒤로">
            ←
          </Link>
          <h1 className="flex-1 font-bold">동승방 찾기</h1>
          <select
            value={regionId}
            onChange={(e) => changeRegion(e.target.value)}
            aria-label="지역 선택"
            className="mr-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm font-semibold"
          >
            <option value="">전체 지역</option>
            {REGIONS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
                {r.overseas ? ` (${r.country})` : ""}
              </option>
            ))}
          </select>
        </div>

        {/* 탭 */}
        <nav className="flex px-4">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 border-b-2 py-2.5 text-sm font-bold transition ${
                tab === t.id ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-400"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      {/* 내 여정 요약 */}
      <section className="mx-4 mt-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
        {origin && dest ? (
          <>
            <p className="text-xs font-bold text-slate-400">
              내 여정{myTime ? ` · ${formatDateTime(myTime.toISOString())}` : ""}
            </p>
            <p className="mt-0.5 truncate text-sm font-bold">
              {origin.name} → {dest.name}
            </p>
          </>
        ) : (
          <p className="text-xs text-slate-500">
            메인에서 출발지·도착지를 정하면 가까운 방을 찾을 수 있어요.{" "}
            <Link href="/" className="font-bold text-indigo-600 underline">
              입력하러 가기
            </Link>
          </p>
        )}
        <div className="mt-3 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-600">우리 팀 인원</p>
            <p className="text-[11px] text-slate-400">요금은 이 인원으로 참여할 때 기준이에요</p>
          </div>
          <Stepper value={teamSize} min={1} max={SERVICE_CONFIG.vehicleCapacity} onChange={setTeamSize} />
        </div>
      </section>

      {/* 탭별 설정 */}
      <div className="mx-4 mt-3">
        {tab === "near" &&
          (myTrip ? (
            <NearControls value={near} onChange={setNear} />
          ) : (
            <div className="rounded-2xl bg-amber-50 p-4 text-xs text-amber-800">
              가까운 방을 찾으려면 내 출발지와 도착지가 필요해요.{" "}
              <Link href="/" className="font-bold underline">
                메인에서 입력하기
              </Link>
            </div>
          ))}
        {tab === "custom" && <CustomFilterPanel value={custom} onChange={setCustom} teamSize={teamSize} currency={region?.fare.currency ?? null} />}
      </div>

      {/* 목록 */}
      {error && !rooms ? (
        <div className="m-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-600">
          {error}
          <button onClick={load} className="ml-2 font-bold underline">
            다시 시도
          </button>
        </div>
      ) : rooms === null ? (
        <Spinner />
      ) : tab === "near" && !myTrip ? null : (
        <section className="mx-4 mt-4">
          <p className="mb-2 text-xs font-bold text-slate-500">
            {region ? region.name : "전체 지역"}의 동승방 {list.length}개
            {tab !== "all" && rooms.length !== list.length && <span className="font-normal text-slate-400"> (전체 {rooms.length}개 중)</span>}
          </p>
          {list.length === 0 ? (
            <p className="rounded-2xl bg-white p-6 text-center text-xs leading-relaxed text-slate-400 ring-1 ring-slate-200">{emptyText}</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {list.map(({ room, distances }) => (
                <li key={room.id}>
                  <RoomCard room={room} distances={distances} busy={joiningId === room.id} onJoin={() => join(room)} onChat={() => chat(room)} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* + 등록하기 (기사님 계정은 방을 만들 수 없다) */}
      {!isDriver && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[1100] mx-auto flex max-w-[430px] justify-end p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <button
            onClick={() => setShowCreate(true)}
            className="pointer-events-auto rounded-full bg-indigo-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-600/30 active:bg-indigo-700"
          >
            + 등록하기
          </button>
        </div>
      )}

      {showCreate && (
        <CreateRoomSheet
          initialOrigin={origin}
          initialDest={dest}
          initialTime={myTime}
          initialSize={teamSize}
          onClose={() => setShowCreate(false)}
          onCreated={(id) => {
            toast("방을 등록했어요! 동승자를 기다려 보세요.");
            router.push(`/rooms/${id}`);
          }}
        />
      )}
    </main>
  );
}

export default function RoomsPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <RoomsInner />
    </Suspense>
  );
}

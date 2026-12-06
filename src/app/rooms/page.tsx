"use client";
// ───────────────────────────────────────────────
// 2번 파트: 동승방 목록
//   탭: 전체 / 가까운(내 출발지·도착지와의 거리 선택) / 맞춤(인원·장소·시간대·요금·방장 필터)
//   선호 합승 필터: 전체 / 남녀 같이 / 남자만 / 여자만 (모든 탭에 함께 적용)
//   방 카드: 출발 시간 · 출발지/도착지 · 방 소개 · 성별 조건 · 짐 · 예상 도착 · 인원 · 모집 상태 · 요금 · 경유지 경로 · 참여/채팅
//   오른쪽 아래 "+ 등록하기"로 새 방 만들기
//
//   받는 쿼리(1번 메인에서): region, oName, oLat, oLng, dName, dLat, dLng, time(ISO), size
//   우리 팀 정보(남·여 인원 · 선호 합승 · 짐): 1번 메인이 브라우저에 저장한 값(loadTripForm)을 불러오고, 이 화면에서 고칠 수 있다.
//     참여할 때 팀 정보와 내 출발지·도착지(myOrigin/myDest)를 함께 보내 경유지가 경로에 들어간다.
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
import { TeamFields, type TeamValue } from "@/components/main/TeamFields"; // 1번 컴포넌트를 가져다 쓰기만 함(수정 X)
import { Spinner, toast, useTick } from "@/components/ui";
import { useMe } from "@/components/useMe";
import { api, errorMessage, formatDateTime } from "@/lib/client";
import { GENDER_PREFS, luggageText } from "@/lib/companion";
import { formatMoney } from "@/lib/fare";
import { getRegion, REGIONS, resolveRegion, SERVICE_CONFIG } from "@/lib/regions";
import {
  DEFAULT_CUSTOM_FILTER,
  filterCustom,
  filterNear,
  matchesRule,
  RULE_FILTERS,
  tripDistances,
  type BrowseRoomDto,
  type CustomFilter,
  type MyTrip,
  type NearOptions,
  type RuleFilter,
} from "@/lib/roomList";
import { loadTripForm } from "@/lib/tripProfile";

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
  const fallbackSize = Math.min(SERVICE_CONFIG.vehicleCapacity, Math.max(1, Math.floor(Number(sp.get("size")) || 1)));
  const [team, setTeam] = useState<TeamValue>({ maleCount: 0, femaleCount: 0, genderPref: "ANY", luggageLarge: 0, luggageSmall: 0 });
  const [editTeam, setEditTeam] = useState(false);
  const [rule, setRule] = useState<RuleFilter>("ALL");
  const genderTotal = team.maleCount + team.femaleCount;
  const teamSize = genderTotal > 0 ? genderTotal : fallbackSize; // 남·여를 안 적었으면 쿼리 size 사용
  const [tab, setTab] = useState<Tab>("all");
  const [near, setNear] = useState<NearOptions>({ originKm: 3, destKm: 3 });
  const [custom, setCustom] = useState<CustomFilter>(DEFAULT_CUSTOM_FILTER);
  const [rooms, setRooms] = useState<BrowseRoomDto[] | null>(null);
  const [error, setError] = useState("");
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const region = getRegion(regionId);
  const isDriver = me?.role === "DRIVER";

  // 1번 메인에서 입력해 둔 우리 팀 정보(남·여·선호 합승·짐)를 불러온다
  useEffect(() => {
    const saved = loadTripForm();
    if (!saved) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTeam((t) => ({
      maleCount: saved.maleCount ?? t.maleCount,
      femaleCount: saved.femaleCount ?? t.femaleCount,
      genderPref: saved.genderPref ?? t.genderPref,
      luggageLarge: saved.luggageLarge ?? t.luggageLarge,
      luggageSmall: saved.luggageSmall ?? t.luggageSmall,
    }));
  }, []);

  const load = useCallback(() => {
    const q = new URLSearchParams({ size: String(teamSize) });
    if (regionId) q.set("region", regionId);
    if (genderTotal > 0) {
      q.set("male", String(team.maleCount));
      q.set("female", String(team.femaleCount));
      q.set("pref", team.genderPref);
    }
    return api<{ rooms: BrowseRoomDto[] }>(`/api/rooms/browse?${q.toString()}`)
      .then((r) => {
        setRooms(r.rooms);
        setError("");
      })
      .catch((e) => setError(errorMessage(e)));
  }, [regionId, teamSize, genderTotal, team.maleCount, team.femaleCount, team.genderPref]);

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
    const ruled = rooms.filter((r) => matchesRule(r.genderRule, rule));
    if (tab === "near") {
      if (!myTrip) return [];
      return filterNear(ruled, myTrip, near).map((r) => ({ room: r.room, distances: { originKm: r.originKm, destKm: r.destKm } }));
    }
    const base = tab === "custom" ? filterCustom(ruled, custom) : ruled;
    return base.map((room) => ({ room, distances: myTrip ? tripDistances(room, myTrip) : undefined }));
  }, [rooms, rule, tab, myTrip, near, custom]);

  /* ---------- 동작 ---------- */
  async function join(room: BrowseRoomDto) {
    if (joiningId) return;
    const ok = window.confirm(
      `이 방에 참여할까요?\n\n${room.originName} → ${room.destName}\n${formatDateTime(room.departAt)}\n` +
        `우리 팀 ${room.teamSize}명 · 팀당 ${formatMoney(room.fare.teamShare, room.fare.currency)} (인당 ${formatMoney(room.fare.perPerson, room.fare.currency)})\n\n` +
        `팀이 더 모이면 팀당 금액은 줄어들어요.`,
    );
    if (!ok) return;
    setJoiningId(room.id);
    try {
      await api(`/api/rooms/${room.id}/join`, { method: "POST", body: JSON.stringify(joinBody(room.teamSize)) });
      toast("방에 참여했어요! 이제 💬 채팅으로 동승자와 이야기할 수 있어요.");
      await load();
    } catch (e) {
      toast(errorMessage(e), "error");
      await load();
    } finally {
      setJoiningId(null);
    }
  }

  /** 참여 요청 본문: 팀 정보 + 내 승하차 지점(방 지점과 다르면 경유지로 들어간다) */
  function joinBody(size: number) {
    return {
      teamSize: size,
      ...(genderTotal > 0 ? { maleCount: team.maleCount, femaleCount: team.femaleCount, genderPref: team.genderPref } : {}),
      luggageLarge: team.luggageLarge,
      luggageSmall: team.luggageSmall,
      myOrigin: origin,
      myDest: dest,
    };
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
        : rule !== "ALL"
          ? "이 합승 조건의 방이 없어요. 필터를 바꾸거나 새 방을 등록해 보세요."
          : "아직 등록된 방이 없어요. 첫 방을 등록해 보세요!";
  const prefInfo = GENDER_PREFS.find((g) => g.id === team.genderPref) ?? GENDER_PREFS[0];
  const teamSummary = [
    genderTotal > 0
      ? `${teamSize}명 (${[team.maleCount && `남${team.maleCount}`, team.femaleCount && `여${team.femaleCount}`].filter(Boolean).join(" ")})`
      : `${teamSize}명 (성별 미입력)`,
    `${prefInfo.icon} ${prefInfo.label}`,
    `🧳 ${luggageText(team)}`,
  ].join(" · ");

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
        <div className="mt-3 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-600">우리 팀</p>
            <p className="mt-0.5 text-xs text-slate-700">{teamSummary}</p>
            <p className="text-[11px] text-slate-400">요금과 참여 가능 여부는 이 정보 기준이에요</p>
          </div>
          <button onClick={() => setEditTeam((v) => !v)} className="shrink-0 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-600">
            {editTeam ? "닫기" : "수정"}
          </button>
        </div>
        {editTeam && <TeamFields value={team} onChange={(patch) => setTeam((t) => ({ ...t, ...patch }))} />}
      </section>

      {/* 선호 합승 필터 */}
      <div className="mx-4 mt-3 flex gap-1.5 overflow-x-auto" role="group" aria-label="선호 합승 필터">
        <span className="shrink-0 self-center pr-1 text-[11px] font-bold text-slate-400">합승 조건</span>
        {RULE_FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => setRule(f.id)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ring-1 transition ${
              rule === f.id ? "bg-indigo-600 text-white ring-indigo-600" : "bg-white text-slate-500 ring-slate-200"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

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
          initialTeam={team}
          fallbackSize={teamSize}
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

"use client";
// ───────────────────────────────────────────────
// 4번 파트: 기사님 페이지
//   차 설정(차종·차량번호·인승, 운행 지역 나라→도시→구) / 운행 지역 방 목록
//   방별: 출발지·도착지, 예상 시간, 받을 수 있는 요금(일반 운행 대비), 참여자 약속 지킴률
//   참여하기(수락) → 채팅방 입장 · 참여 확정 · 배정 취소(출발 10분 전까지) · 운행 완료(출발 시간 이후)
//   API: /api/driver/settings, /api/driver/rooms, /api/driver/rooms/{id}/(accept|confirm|cancel|complete)
// ───────────────────────────────────────────────
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CarSettingsSheet, DistrictChip } from "@/components/driver/CarSettingsSheet";
import { DriverRoomCard } from "@/components/driver/DriverRoomCard";
import { Spinner, toast, TrustBadge, useTick } from "@/components/ui";
import { logout, useMe } from "@/components/useMe";
import { api, errorMessage, formatDateTime } from "@/lib/client";
import { CANCEL_LOCK_MIN, driverTitle, passengerSeats, type DriverRoomDto, type DriverSettingsDto } from "@/lib/driver";
import { areaLabel, findCity, inServiceArea } from "@/lib/driverAreas";

type Tab = "open" | "mine" | "done";
const REFRESH_MS = 10000;

export default function DriverPage() {
  const router = useRouter();
  const me = useMe();
  useTick();

  const [settings, setSettings] = useState<DriverSettingsDto | null>(null);
  const [rooms, setRooms] = useState<DriverRoomDto[] | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("open");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  const isDriver = me?.role === "DRIVER";

  const load = useCallback(() => {
    return Promise.all([api<{ settings: DriverSettingsDto }>("/api/driver/settings"), api<{ rooms: DriverRoomDto[] }>("/api/driver/rooms")])
      .then(([s, r]) => {
        setSettings(s.settings);
        setRooms(r.rooms);
        setError("");
      })
      .catch((e) => setError(errorMessage(e)));
  }, []);

  useEffect(() => {
    if (!isDriver) return;
    load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), REFRESH_MS);
    return () => clearInterval(t);
  }, [isDriver, load]);

  const city = findCity(settings?.serviceCity);
  const lists = useMemo(() => {
    const all = rooms ?? [];
    return {
      // 급한 콜(출발 20분 전 기사님 없음)을 맨 위로
      open: all
        .filter((r) => r.assignment === "open" && inServiceArea(r.area, settings?.serviceCity ?? null, settings?.serviceDistrict ?? null))
        .sort((a, b) => Number(b.urgent) - Number(a.urgent)),
      mine: all.filter((r) => r.assignment === "mine" && !r.completedAt),
      done: all.filter((r) => r.assignment === "mine" && r.completedAt).reverse(),
    };
  }, [rooms, settings]);

  /* ---------- 동작 ---------- */
  async function run(roomId: string, fn: () => Promise<unknown>, success: string) {
    if (busyId) return;
    setBusyId(roomId);
    try {
      await fn();
      toast(success);
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      await load();
      setBusyId(null);
    }
  }

  function accept(room: DriverRoomDto) {
    if (!window.confirm(`이 방에 참여할까요?\n\n${room.originName} → ${room.destName}\n${formatDateTime(room.departAt)} · 승객 ${room.occupied}명\n\n출발 ${CANCEL_LOCK_MIN}분 전부터는 배정을 취소할 수 없어요.`)) return;
    run(room.id, () => api(`/api/driver/rooms/${room.id}/accept`, { method: "POST" }), "방에 참여했어요! 채팅방에서 승객과 탑승 장소를 정해 보세요.");
  }

  function confirm(room: DriverRoomDto, want: boolean) {
    if (want && !window.confirm("이 방의 운행을 확정할까요? 승객들에게 알림이 가요.")) return;
    run(
      room.id,
      () => api(`/api/driver/rooms/${room.id}/confirm`, { method: "POST", body: JSON.stringify({ confirmed: want }) }),
      want ? "운행을 확정했어요 ✅" : "운행 확정을 취소했어요.",
    );
  }

  function cancel(room: DriverRoomDto) {
    if (!window.confirm(`배정을 취소할까요?\n\n승객들에게 취소 알림이 가요. 출발 ${CANCEL_LOCK_MIN}분 전부터는 취소할 수 없어요.`)) return;
    run(room.id, () => api(`/api/driver/rooms/${room.id}/cancel`, { method: "POST" }), "배정을 취소했어요.");
  }

  async function complete(room: DriverRoomDto) {
    if (!window.confirm(`운행을 완료할까요?\n\n${room.originName} → ${room.destName}`)) return;
    if (busyId) return;
    setBusyId(room.id);
    try {
      await api(`/api/driver/rooms/${room.id}/complete`, { method: "POST" });
      toast("운행 완료! 수고하셨어요 🙏");
      setTab("done");
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      await load();
      setBusyId(null);
    }
  }

  async function quickDistrict(districtId: string | null) {
    if (!settings?.serviceCity) return;
    const prev = settings;
    setSettings({ ...settings, serviceDistrict: districtId }); // 바로 반영하고 저장
    try {
      const { settings: saved } = await api<{ settings: DriverSettingsDto }>("/api/driver/settings", {
        method: "PATCH",
        body: JSON.stringify({ serviceCity: settings.serviceCity, serviceDistrict: districtId }),
      });
      setSettings(saved);
    } catch (e) {
      setSettings(prev);
      toast(errorMessage(e), "error");
    }
  }

  /* ---------- 화면 ---------- */
  if (!me) return <Spinner />;
  if (!isDriver) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center p-6 text-center">
        <p className="text-4xl">🚐</p>
        <p className="mt-2 font-bold">기사님 계정으로만 들어올 수 있어요</p>
        <Link href="/" className="mt-4 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white">
          메인으로
        </Link>
      </main>
    );
  }

  const seats = passengerSeats(settings?.seatCount);
  const list = lists[tab];
  const empty = {
    open: settings?.serviceCity ? `${areaLabel(settings.serviceCity, settings.serviceDistrict)}에 기사님을 기다리는 방이 없어요.` : "기사님을 기다리는 방이 없어요.",
    mine: "맡은 운행이 없어요. '새 콜'에서 방에 참여해 보세요.",
    done: "최근 7일 동안 완료한 운행이 없어요.",
  }[tab];

  return (
    <main className="flex flex-1 flex-col pb-10">
      {/* 헤더 */}
      <header className="sticky top-0 z-[1000] border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="text-xl">🚐</span>
            <span className="text-lg font-black tracking-tight text-indigo-700">기사님 페이지</span>
          </div>
          <button onClick={logout} className="text-xs text-slate-400 underline">
            로그아웃
          </button>
        </div>
        <nav className="flex px-4">
          {(
            [
              ["open", "새 콜"],
              ["mine", "내 운행"],
              ["done", "완료"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex-1 border-b-2 py-2.5 text-sm font-bold transition ${tab === id ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-400"}`}
            >
              {label}
              {rooms && <span className="ml-1 text-xs font-semibold">{lists[id].length}</span>}
            </button>
          ))}
        </nav>
      </header>

      {/* 기사님 · 차 정보 */}
      <section className="mx-4 mt-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
        <div className="flex items-center justify-between gap-2">
          <p className="font-bold">
            {driverTitle(me.name)} <TrustBadge trust={settings?.trust ?? me.trust} showRides driver />
          </p>
          <button onClick={() => setShowSettings(true)} disabled={!settings} className="shrink-0 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700">
            ⚙️ 차 설정
          </button>
        </div>
        {settings && (
          <div className="mt-2 space-y-1 text-xs text-slate-600">
            <p>
              🚗 {settings.carModel ?? "차종 미설정"} · {settings.carNumber ?? "차량번호 미설정"} ·{" "}
              {settings.seatCount ? (
                <b>
                  {settings.seatCount}인승 (승객 {seats}명)
                </b>
              ) : (
                <b className="text-amber-600">인승 미설정</b>
              )}
            </p>
            <p>📍 운행 지역: {areaLabel(settings.serviceCity, settings.serviceDistrict)}</p>
          </div>
        )}
        {settings && !settings.seatCount && (
          <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-800">차 설정에서 몇 인승인지 정하면 태울 수 있는 방을 알려 드려요.</p>
        )}
      </section>

      {/* 구 빠른 선택 (새 콜) */}
      {tab === "open" && settings && (
        <div className="mx-4 mt-3">
          {city ? (
            city.city.districts.length > 0 && (
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                <DistrictChip on={!settings.serviceDistrict} onClick={() => quickDistrict(null)}>
                  {city.city.name} 전체
                </DistrictChip>
                {city.city.districts.map((d) => (
                  <DistrictChip key={d.id} on={settings.serviceDistrict === d.id} onClick={() => quickDistrict(d.id)}>
                    {d.name}
                  </DistrictChip>
                ))}
              </div>
            )
          ) : (
            <button onClick={() => setShowSettings(true)} className="w-full rounded-xl bg-indigo-50 px-3 py-2 text-left text-xs text-indigo-700">
              운행 도시를 정하면 구별로 골라 볼 수 있어요. <b className="underline">지역 설정하기</b>
            </button>
          )}
        </div>
      )}

      {/* 목록 */}
      {error && !rooms ? (
        <div className="m-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-600">
          {error}
          <button onClick={load} className="ml-2 font-bold underline">
            다시 시도
          </button>
        </div>
      ) : rooms === null || settings === null ? (
        <Spinner />
      ) : list.length === 0 ? (
        <p className="mx-4 mt-4 rounded-2xl bg-white p-6 text-center text-xs leading-relaxed text-slate-400 ring-1 ring-slate-200">{empty}</p>
      ) : (
        <ul className="mx-4 mt-4 flex flex-col gap-3">
          {list.map((room) => (
            <li key={room.id}>
              <DriverRoomCard
                room={room}
                seatCount={settings.seatCount}
                busy={busyId === room.id}
                onAccept={() => accept(room)}
                onChat={() => router.push(`/rooms/${room.id}`)}
                onConfirm={(want) => confirm(room, want)}
                onCancel={() => cancel(room)}
                onComplete={() => complete(room)}
              />
            </li>
          ))}
        </ul>
      )}

      {showSettings && settings && (
        <CarSettingsSheet
          settings={settings}
          onClose={() => setShowSettings(false)}
          onSaved={(s) => {
            setSettings(s);
            setShowSettings(false);
            toast("차 설정을 저장했어요.");
          }}
        />
      )}
    </main>
  );
}

"use client";
// ───────────────────────────────────────────────
// 🚧 2번 파트(방 목록) 자리의 임시 화면
// 팀원이 이 파일을 자기 화면으로 바꾸면 된다. 이 화면이 받는 쿼리와 사용하는 API는 README 참고.
//   - 받는 쿼리: region, oName, oLat, oLng, dName, dLat, dLng, time(ISO), size
//   - 방 목록:   GET  /api/rooms?region=&oLat=&oLng=&dLat=&dLng=&time=&size=
//   - 방 만들기: POST /api/rooms  → { id }
//   - 방 입장:   /rooms/{id}?size=팀인원  (3번 파트 채팅 화면)
// ───────────────────────────────────────────────
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { SeatGauge, Spinner, StatusBadge, toast, TrustBadge } from "@/components/ui";
import { api, errorMessage, formatDateTime } from "@/lib/client";
import { getRegion } from "@/lib/regions";
import type { RoomSummaryDto } from "@/lib/types";

type Row = RoomSummaryDto & { matched: boolean };

function RoomsInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const region = getRegion(sp.get("region") ?? "");
  const size = Math.max(1, Number(sp.get("size")) || 1);
  const time = sp.get("time");
  const [rooms, setRooms] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);

  const hasQuery = !!(region && sp.get("oLat") && sp.get("dLat") && time);

  useEffect(() => {
    const q = new URLSearchParams();
    for (const k of ["region", "oLat", "oLng", "dLat", "dLng", "time", "size"]) {
      const v = sp.get(k);
      if (v) q.set(k, v);
    }
    api<{ rooms: Row[] }>(`/api/rooms?${q.toString()}`)
      .then((r) => setRooms(r.rooms))
      .catch((e) => setError(errorMessage(e)));
  }, [sp]);

  async function createRoom() {
    if (!hasQuery) return;
    setCreating(true);
    try {
      const { id } = await api<{ id: string }>("/api/rooms", {
        method: "POST",
        body: JSON.stringify({
          regionId: region!.id,
          originName: sp.get("oName"),
          originLat: Number(sp.get("oLat")),
          originLng: Number(sp.get("oLng")),
          destName: sp.get("dName"),
          destLat: Number(sp.get("dLat")),
          destLng: Number(sp.get("dLng")),
          departAt: time,
          teamSize: size,
        }),
      });
      toast("방을 만들었어요! 동승자를 기다려 보세요.");
      router.push(`/rooms/${id}`);
    } catch (e) {
      toast(errorMessage(e), "error");
      setCreating(false);
    }
  }

  const matched = rooms?.filter((r) => r.matched) ?? [];
  const others = rooms?.filter((r) => !r.matched) ?? [];

  return (
    <main className="flex flex-1 flex-col pb-10">
      <header className="sticky top-0 z-[1000] flex items-center gap-2 border-b border-slate-200 bg-white px-2 py-3">
        <Link href="/" className="rounded-lg px-2 py-1 text-xl" aria-label="뒤로">
          ←
        </Link>
        <h1 className="font-bold">동승 찾기 결과</h1>
      </header>

      <div className="mx-4 mt-3 rounded-xl bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
        🚧 2번 파트(방 목록) 임시 화면이에요. 팀원 화면으로 교체될 예정이에요.
      </div>

      {hasQuery && (
        <section className="mx-4 mt-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <p className="text-xs font-bold text-slate-400">
            {region!.name} · {formatDateTime(time!)} · {size}명
          </p>
          <p className="mt-1 font-bold">
            {sp.get("oName")} → {sp.get("dName")}
          </p>
          <button
            onClick={createRoom}
            disabled={creating}
            className="mt-3 w-full rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white disabled:opacity-50"
          >
            {creating ? "만드는 중…" : "➕ 이 조건으로 새 방 만들기"}
          </button>
        </section>
      )}

      {error ? (
        <p className="m-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-600">{error}</p>
      ) : rooms === null ? (
        <Spinner />
      ) : (
        <>
          <RoomSection title={`조건이 맞는 방 ${matched.length}개`} hint="출발 ±30분 · 출발지·도착지 3km 이내" rooms={matched} size={size} empty="조건이 맞는 방이 없어요. 새 방을 만들어 보세요!" />
          <RoomSection title={`${region?.name ?? "전체"}의 다른 방 ${others.length}개`} rooms={others} size={size} empty="다른 방이 없어요." />
        </>
      )}
    </main>
  );
}

function RoomSection({ title, hint, rooms, size, empty }: { title: string; hint?: string; rooms: Row[]; size: number; empty: string }) {
  return (
    <section className="mx-4 mt-5">
      <h2 className="text-sm font-bold text-slate-700">{title}</h2>
      {hint && <p className="text-[11px] text-slate-400">{hint}</p>}
      {rooms.length === 0 ? (
        <p className="mt-2 rounded-xl bg-white p-4 text-center text-xs text-slate-400 ring-1 ring-slate-200">{empty}</p>
      ) : (
        <ul className="mt-2 flex flex-col gap-2">
          {rooms.map((r) => (
            <li key={r.id}>
              <Link href={`/rooms/${r.id}?size=${size}`} className="block rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200 active:bg-slate-50">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">{formatDateTime(r.departAt)}</span>
                  <div className="flex items-center gap-1">
                    {r.hasDriver && <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-sky-700">기사님 배정</span>}
                    <StatusBadge status={r.status} />
                  </div>
                </div>
                <p className="mt-1 truncate font-bold">
                  {r.originName} → {r.destName}
                </p>
                <div className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                  방장 {r.hostName} <TrustBadge trust={r.hostTrust} showRides />
                </div>
                <div className="mt-2">
                  <SeatGauge occupied={r.occupied} capacity={r.capacity} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function RoomsPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <RoomsInner />
    </Suspense>
  );
}

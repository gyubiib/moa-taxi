"use client";
// 1번 메인: "동승 찾기" 자동매칭 결과 (잘 맞는 방 최대 3개 → 고른 방 참여하기 / 직접 검색하기)
import { useState } from "react";
import { SeatGauge, Spinner, TrustBadge } from "@/components/ui";
import { formatDateTime, relativeDeparture } from "@/lib/client";
import { GENDER_PREFS, luggageText } from "@/lib/companion";
import { formatMoney, formatRate } from "@/lib/fare";
import type { RecommendedRoomDto } from "@/lib/recommend";

interface Props {
  rooms: RecommendedRoomDto[] | null; // null = 찾는 중
  error: string;
  busy: boolean;
  onJoin: (room: RecommendedRoomDto) => void;
  onCreate: () => void;
  onBrowse: () => void;
  onRetry: () => void;
  onClose: () => void;
}

function diffText(min: number) {
  if (min === 0) return "같은 시간";
  return `${Math.abs(min)}분 ${min > 0 ? "늦게" : "일찍"}`;
}

export function AutoMatchSheet({ rooms, error, busy, onJoin, onCreate, onBrowse, onRetry, onClose }: Props) {
  const [picked, setPicked] = useState<string | null>(null);
  const selected = rooms?.find((r) => r.id === (picked ?? rooms[0]?.id)) ?? null;

  return (
    <div className="fixed inset-0 z-[1200] flex items-end justify-center bg-black/40" onClick={onClose}>
      <div
        role="dialog"
        aria-label="자동매칭 결과"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88dvh] w-full max-w-[430px] flex-col rounded-t-3xl bg-slate-50"
      >
        <div className="flex items-center justify-between px-5 pb-2 pt-4">
          <div>
            <p className="text-lg font-extrabold">✨ 자동매칭 결과</p>
            <p className="text-xs text-slate-500">출발 ±30분, 출발지·도착지 3km 이내, 성별 조건이 맞는 방이에요</p>
          </div>
          <button onClick={onClose} className="rounded-lg px-2 py-1 text-xl text-slate-400" aria-label="닫기">
            ✕
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-2">
          {rooms === null && !error ? (
            <div className="h-40">
              <Spinner label="잘 맞는 방을 찾는 중…" />
            </div>
          ) : error ? (
            <div className="rounded-2xl bg-white p-5 text-center ring-1 ring-slate-200">
              <p className="text-sm font-semibold text-rose-600">{error}</p>
              <button onClick={onRetry} className="mt-3 rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700">
                다시 찾기
              </button>
            </div>
          ) : rooms!.length === 0 ? (
            <div className="rounded-2xl bg-white p-6 text-center ring-1 ring-slate-200">
              <p className="text-3xl">🔍</p>
              <p className="mt-2 font-bold">조건에 맞는 방이 아직 없어요</p>
              <p className="mt-1 text-xs text-slate-500">새 방을 만들면 같은 방향 여행자가 들어올 수 있어요.</p>
            </div>
          ) : (
            <ul className="flex flex-col gap-2" role="radiogroup" aria-label="추천 방">
              {rooms!.map((r, i) => {
                const on = selected?.id === r.id;
                const rule = GENDER_PREFS.find((g) => g.id === r.genderRule)!;
                return (
                  <li key={r.id}>
                    <button
                      role="radio"
                      aria-checked={on}
                      onClick={() => setPicked(r.id)}
                      className={`block w-full rounded-2xl bg-white p-3.5 text-left ring-2 transition ${on ? "ring-indigo-500" : "ring-transparent shadow-sm"}`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${on ? "border-indigo-600 bg-indigo-600" : "border-slate-300"}`}>
                          {on && <span className="h-2 w-2 rounded-full bg-white" />}
                        </span>
                        {i === 0 && <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-700">가장 잘 맞아요</span>}
                        {r.genderRule !== "ANY" && (
                          <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-bold text-violet-700">
                            {rule.icon} {rule.label}
                          </span>
                        )}
                        <span className="ml-auto text-[11px] font-semibold text-amber-600">{relativeDeparture(r.departAt)}</span>
                      </div>
                      <p className="mt-1.5 truncate text-[15px] font-extrabold">
                        <span className="text-blue-600">{r.originName}</span> <span className="text-slate-400">→</span>{" "}
                        <span className="text-rose-600">{r.destName}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        🕐 {formatDateTime(r.departAt)} ({diffText(r.match.diffMin)}) · 출발지 {r.match.originKm}km · 도착지 {r.match.destKm}km 차이
                      </p>
                      <div className="mt-2">
                        <SeatGauge occupied={r.occupied} capacity={r.capacity} />
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                        <span className="flex items-center gap-1">
                          방장 {r.hostName} <TrustBadge trust={r.hostTrust} />
                        </span>
                        <span>🧳 {luggageText(r.luggage)}</span>
                      </div>
                      <div className="mt-2 flex items-end justify-between rounded-xl bg-indigo-50 px-3 py-2">
                        <span className="text-[11px] text-indigo-900">
                          참여하면 {r.fare.teamCount}팀 {r.fare.totalPeople}/{r.capacity}명 · 팀당
                          {r.fare.discountRate > 0 && <b className="ml-1 text-emerald-700">{formatRate(r.fare.discountRate)} 할인</b>}
                        </span>
                        <span className="text-right text-sm font-extrabold text-indigo-700">
                          {formatMoney(r.fare.teamShare, r.fare.currency)}
                          <span className="block text-[11px] font-semibold text-slate-500">우리 팀 인당 {formatMoney(r.fare.perPerson, r.fare.currency)}</span>
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* 아래 버튼: 참여하기(없으면 새 방 만들기) / 직접 검색하기 */}
        <div className="space-y-2 border-t border-slate-200 bg-white px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          {rooms && rooms.length > 0 ? (
            <button
              onClick={() => selected && onJoin(selected)}
              disabled={!selected || busy}
              className="w-full rounded-2xl bg-indigo-600 py-3.5 font-extrabold text-white shadow-lg shadow-indigo-200 disabled:opacity-50"
            >
              {busy ? "참여하는 중…" : selected ? `참여하기 · 우리 팀 ${formatMoney(selected.fare.teamPay, selected.fare.currency)}` : "참여할 방을 골라 주세요"}
            </button>
          ) : rooms && !error ? (
            <button
              onClick={onCreate}
              disabled={busy}
              className="w-full rounded-2xl bg-indigo-600 py-3.5 font-extrabold text-white shadow-lg shadow-indigo-200 disabled:opacity-50"
            >
              {busy ? "방 만드는 중…" : "＋ 이 조건으로 새 방 만들기"}
            </button>
          ) : null}
          <button onClick={onBrowse} disabled={busy} className="w-full rounded-2xl bg-slate-100 py-3.5 font-bold text-slate-700 disabled:opacity-50">
            🔎 직접 방 검색하기
          </button>
        </div>
      </div>
    </div>
  );
}

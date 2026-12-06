"use client";
// 2번 파트: 방 카드 (출발 시간 · 출발지/도착지 · 방 소개 · 성별 조건 · 짐 · 예상 도착 · 인원 · 모집 상태 · 요금 · 경유지 경로 · 참여/채팅)
import { useState } from "react";
import { StopsMap } from "@/components/StopsMap";
import { SeatGauge, StatusBadge, TrustBadge } from "@/components/ui";
import { formatDateTime, formatTime, relativeDeparture } from "@/lib/client";
import { estimateArrival, formatDuration, TRAFFIC_LABEL } from "@/lib/eta";
import { formatMoney, formatRate } from "@/lib/fare";
import { GENDER_PREFS, luggageText } from "@/lib/companion";
import type { BrowseRoomDto } from "@/lib/roomList";
import { hasWaypoints } from "@/lib/route";

const LEVEL_COLOR = {
  rush: "bg-rose-50 text-rose-600",
  day: "bg-slate-100 text-slate-600",
  evening: "bg-teal-50 text-teal-700",
  night: "bg-indigo-50 text-indigo-700",
} as const;

function km(n: number) {
  return n < 1 ? `${Math.round(n * 1000)}m` : `${n.toFixed(1)}km`;
}

interface Props {
  room: BrowseRoomDto;
  distances?: { originKm: number; destKm: number };
  busy: boolean;
  onJoin: () => void;
  onChat: () => void;
}

export function RoomCard({ room, distances, busy, onJoin, onChat }: Props) {
  const [showRoute, setShowRoute] = useState(false);
  const rule = GENDER_PREFS.find((g) => g.id === room.genderRule) ?? GENDER_PREFS[0];
  const waypoints = hasWaypoints(room.stops);
  const eta = estimateArrival(new Date(room.departAt), room.distanceKm, room.regionId);
  const left = room.capacity - room.occupied;
  const recruiting = room.status === "RECRUITING";
  const { fare } = room;
  const fitsTeam = left >= room.teamSize;

  let joinLabel = "참여";
  let joinDisabled = busy;
  if (room.isMember) {
    joinLabel = "참여 중";
    joinDisabled = true;
  } else if (!recruiting) {
    joinLabel = "모집 완료";
    joinDisabled = true;
  } else if (!fitsTeam) {
    joinLabel = left <= 0 ? "자리 없음" : `${left}자리 남음`;
    joinDisabled = true;
  } else if (room.joinBlock) {
    joinLabel = "참여 불가";
    joinDisabled = true;
  }

  return (
    <article className={`rounded-2xl bg-white p-4 shadow-sm ring-1 ${room.isMember ? "ring-indigo-300" : "ring-slate-200"}`}>
      {/* 출발 시간 + 상태 */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-slate-800">{formatDateTime(room.departAt)}</p>
          <p className="text-[11px] text-slate-400">{relativeDeparture(room.departAt)}</p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
          {room.isMember && <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-700">참여 중</span>}
          {room.hasDriver && <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-sky-700">기사님 배정</span>}
          <StatusBadge status={room.status} />
        </div>
      </div>

      {/* 출발지 → 도착지 */}
      <div className="mt-3 flex gap-2.5">
        <div className="flex flex-col items-center pt-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
          <span className="my-0.5 w-px flex-1 bg-slate-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-rose-600" />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div>
            <p className="truncate text-sm font-semibold">{room.originName}</p>
            {distances && <p className="text-[11px] text-blue-600">내 출발지에서 {km(distances.originKm)}</p>}
          </div>
          <div>
            <p className="truncate text-sm font-semibold">{room.destName}</p>
            {distances && <p className="text-[11px] text-rose-600">내 도착지에서 {km(distances.destKm)}</p>}
          </div>
        </div>
      </div>

      {/* 방 소개 · 성별 조건 · 짐 · 경유 */}
      {room.description && <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">💬 {room.description}</p>}
      <div className="mt-2 flex flex-wrap gap-1 text-[11px]">
        <span className={`rounded-full px-2 py-0.5 font-semibold ${room.genderRule === "ANY" ? "bg-slate-100 text-slate-600" : "bg-violet-100 text-violet-700"}`}>
          {rule.icon} {rule.label}
        </span>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">🧳 {luggageText(room.luggage)}</span>
        {waypoints && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">🗺 경유 {room.stops.length - 2}곳</span>}
      </div>

      {/* 예상 도착 */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-50 px-3 py-2 text-xs">
        <span className="text-slate-500">예상 도착</span>
        <span className="font-bold text-slate-800">{formatTime(eta.arriveAt.toISOString())}</span>
        <span className="text-slate-400">
          · 약 {formatDuration(eta.durationMin)} · {room.distanceKm}km
        </span>
        <span className={`ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${LEVEL_COLOR[eta.level]}`}>{TRAFFIC_LABEL[eta.level]}</span>
      </div>

      {/* 인원 */}
      <div className="mt-3">
        <SeatGauge occupied={room.occupied} capacity={room.capacity} />
        <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500">
          {room.memberCount}팀 · 방장 {room.hostName} <TrustBadge trust={room.hostTrust} />
        </p>
      </div>

      {/* 요금 */}
      <div className="mt-3 flex items-end justify-between border-t border-slate-100 pt-3">
        <div>
          <p className="text-[11px] text-slate-500">
            {room.isMember ? `현재 ${fare.teamCount}팀 기준 팀당` : `${room.teamSize}명 참여 시 팀당`}
          </p>
          <p className="text-lg font-black text-indigo-700">
            {formatMoney(fare.teamShare, fare.currency)}
            {room.overseas && <span className="ml-1 text-xs font-semibold text-slate-400">≈ {formatMoney(fare.krw.teamShare, "KRW")}</span>}
          </p>
        </div>
        <div className="text-right text-[11px] text-slate-500">
          <p>
            우리 팀 {fare.teamSize}명 · 인당 <b className="text-slate-800">{formatMoney(fare.perPerson, fare.currency)}</b>
          </p>
          {fare.discountRate > 0 && <p className="font-semibold text-emerald-600">혼자 탈 때보다 {formatRate(fare.discountRate)} 할인</p>}
        </div>
      </div>

      {room.joinBlock && !room.isMember && recruiting && <p className="mt-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-600">🚫 {room.joinBlock}</p>}

      {/* 경로 */}
      <button type="button" onClick={() => setShowRoute((v) => !v)} className="mt-2 text-[11px] font-semibold text-indigo-600">
        {showRoute ? "경로 접기 ▲" : `🗺 경로 보기${waypoints ? ` (경유 ${room.stops.length - 2}곳)` : ""} ▼`}
      </button>
      {showRoute && (
        <div className="mt-2">
          <StopsMap stops={room.stops} />
        </div>
      )}

      {/* 버튼 */}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          onClick={onJoin}
          disabled={joinDisabled}
          className="rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white active:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-500"
        >
          {busy ? "참여하는 중…" : joinLabel}
        </button>
        <button
          onClick={onChat}
          className={`rounded-xl py-2.5 text-sm font-bold ring-1 ${
            room.isMember ? "bg-white text-indigo-700 ring-indigo-300 active:bg-indigo-50" : "bg-white text-slate-400 ring-slate-200"
          }`}
        >
          💬 채팅
        </button>
      </div>
    </article>
  );
}

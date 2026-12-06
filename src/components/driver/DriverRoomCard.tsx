"use client";
// 4번 파트: 기사님용 방 카드 — 출발지·도착지, 방 소개, 성별 조건·짐, 경유지 경로, 예상 시간, 받을 수 있는 요금(일반 운행 대비),
//   참여자(팀별 승하차 지점·성별·짐·약속 지킴률), 참여·확정·취소·완료. 내 다른 운행과 시간이 겹치면 참여할 수 없다(room.conflict).
import { useState } from "react";
import { StopsMap } from "@/components/StopsMap";
import { SeatGauge, StatusBadge, TrustBadge } from "@/components/ui";
import { formatDateTime, formatTime, relativeDeparture } from "@/lib/client";
import {
  averagePromise,
  canCancelAssignment,
  canComplete,
  CANCEL_LOCK_MIN,
  driverEarnings,
  passengerSeats,
  type DriverRoomDto,
} from "@/lib/driver";
import { GENDER_PREFS, luggageText } from "@/lib/companion";
import { findDistrict, findCity } from "@/lib/driverAreas";
import { estimateArrival, formatDuration, TRAFFIC_LABEL } from "@/lib/eta";
import { formatMoney, toKrw } from "@/lib/fare";
import { getRegion } from "@/lib/regions";
import { hasWaypoints } from "@/lib/route";

function areaName(area: DriverRoomDto["area"]) {
  if (!area) return null;
  const c = findCity(area.cityId);
  const d = findDistrict(area.cityId, area.districtId);
  return d ? `${c?.city.name ?? ""} ${d.name}` : c?.city.name ?? null;
}

interface Props {
  room: DriverRoomDto;
  seatCount: number | null;
  busy: boolean;
  onAccept: () => void;
  onChat: () => void;
  onConfirm: (want: boolean) => void;
  onCancel: () => void;
  onComplete: () => void;
}

export function DriverRoomCard({ room, seatCount, busy, onAccept, onChat, onConfirm, onCancel, onComplete }: Props) {
  const [showRoute, setShowRoute] = useState(false);
  const rule = GENDER_PREFS.find((g) => g.id === room.genderRule) ?? GENDER_PREFS[0];
  const waypoints = hasWaypoints(room.stops);
  const depart = new Date(room.departAt);
  const eta = estimateArrival(depart, room.distanceKm, room.regionId);
  const earn = driverEarnings(room.fare, eta.durationMin);
  const cur = room.fare.currency;
  const regionFare = getRegion(room.regionId)?.fare;
  const krw = (n: number) => (room.overseas && regionFare ? ` ≈ ${formatMoney(toKrw(n, regionFare), "KRW")}` : "");

  const seats = passengerSeats(seatCount);
  const tooMany = seats !== null && room.occupied > seats;
  const mayGrow = seats !== null && !tooMany && room.status === "RECRUITING" && room.capacity > seats;
  const avg = averagePromise(room.members.map((m) => m.trust));
  const mine = room.assignment === "mine";
  const done = !!room.completedAt;
  const cancelable = canCancelAssignment(depart);
  const completable = canComplete(depart);

  return (
    <article
      className={`rounded-2xl bg-white p-4 shadow-sm ${room.urgent && !mine ? "ring-2 ring-rose-400" : `ring-1 ${mine && !done ? "ring-sky-300" : "ring-slate-200"}`}`}
    >
      {room.urgent && !mine && (
        <p className="-mx-4 -mt-4 mb-3 rounded-t-2xl bg-rose-600 px-4 py-1.5 text-xs font-bold text-white">
          🚨 급한 콜 · 출발 20분 전인데 기사님이 없어요. 먼저 수락하면 배정돼요
        </p>
      )}
      {/* 출발 시간 + 상태 */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-slate-800">{formatDateTime(room.departAt)}</p>
          <p className="text-[11px] text-slate-400">{done ? "운행 완료" : relativeDeparture(room.departAt)}</p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
          {done ? (
            <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-bold text-white">운행 완료</span>
          ) : mine ? (
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${room.driverConfirmed ? "bg-sky-600 text-white" : "bg-sky-100 text-sky-700"}`}>
              {room.driverConfirmed ? "운행 확정" : "내 배정 · 확정 전"}
            </span>
          ) : null}
          <StatusBadge status={room.status} />
        </div>
      </div>

      {/* 경로 */}
      <div className="mt-3 flex gap-2.5">
        <div className="flex flex-col items-center pt-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
          <span className="my-0.5 w-px flex-1 bg-slate-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-rose-600" />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div>
            <p className="truncate text-sm font-semibold">{room.originName}</p>
            {areaName(room.area) && <p className="text-[11px] text-slate-400">{areaName(room.area)}</p>}
          </div>
          <div>
            <p className="truncate text-sm font-semibold">{room.destName}</p>
            {areaName(room.destArea) && <p className="text-[11px] text-slate-400">{areaName(room.destArea)}</p>}
          </div>
        </div>
      </div>

      {/* 방 소개 · 성별 조건 · 짐 · 경유 */}
      {room.description && <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">💬 {room.description}</p>}
      <div className="mt-2 flex flex-wrap gap-1 text-[11px]">
        <span className={`rounded-full px-2 py-0.5 font-semibold ${room.genderRule === "ANY" ? "bg-slate-100 text-slate-600" : "bg-violet-100 text-violet-700"}`}>
          {rule.icon} {rule.label}
        </span>
        <span className={`rounded-full px-2 py-0.5 ${room.luggage.luggageLarge > 0 ? "bg-orange-100 font-semibold text-orange-700" : "bg-slate-100 text-slate-600"}`}>
          🧳 {luggageText(room.luggage)}
        </span>
        {waypoints && <span className="rounded-full bg-sky-100 px-2 py-0.5 font-semibold text-sky-700">🗺 경유 {room.stops.length - 2}곳</span>}
      </div>
      <button type="button" onClick={() => setShowRoute((v) => !v)} className="mt-2 text-[11px] font-semibold text-indigo-600">
        {showRoute ? "경로 접기 ▲" : `🗺 운행 경로 보기${waypoints ? ` (승하차 ${room.stops.length}곳)` : ""} ▼`}
      </button>
      {showRoute && (
        <div className="mt-2">
          <StopsMap stops={room.stops} />
        </div>
      )}

      {/* 예상 시간 */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-50 px-3 py-2 text-xs">
        <span className="text-slate-500">예상</span>
        <span className="font-bold text-slate-800">
          {formatTime(room.departAt)} → {formatTime(eta.arriveAt.toISOString())}
        </span>
        <span className="text-slate-400">
          · 약 {formatDuration(eta.durationMin)} · {room.distanceKm}km
        </span>
        <span className="ml-auto rounded-full bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 ring-1 ring-slate-200">{TRAFFIC_LABEL[eta.level]}</span>
      </div>

      {/* 받을 수 있는 요금 */}
      <div className="mt-3 rounded-xl bg-emerald-50 p-3">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[11px] font-semibold text-emerald-700">예상 실수령</p>
            <p className="text-xl font-black text-emerald-700">
              {formatMoney(earn.net, cur)}
              <span className="ml-1 text-xs font-semibold text-emerald-600/70">{krw(earn.net)}</span>
            </p>
          </div>
          <div className="text-right">
            <p className="rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">
              일반 운행보다 {earn.extra >= 0 ? "+" : "−"}
              {formatMoney(Math.abs(earn.extra), cur)} ({earn.extraRate >= 0 ? "+" : ""}
              {earn.extraRate}%)
            </p>
            {earn.perHour !== null && <p className="mt-1 text-[11px] text-emerald-700">시간당 약 {formatMoney(earn.perHour, cur)}</p>}
          </div>
        </div>
        <dl className="mt-2 grid grid-cols-3 gap-1 border-t border-emerald-100 pt-2 text-center text-[11px]">
          <div>
            <dt className="text-slate-500">일반 운행</dt>
            <dd className="font-semibold text-slate-600">{formatMoney(earn.original, cur)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">MOA 수입(총 결제액)</dt>
            <dd className="font-semibold text-slate-700">{formatMoney(earn.revenue, cur)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">수수료 10%</dt>
            <dd className="font-semibold text-slate-600">−{formatMoney(earn.fee, cur)}</dd>
          </div>
        </dl>
        <p className="mt-1 text-[10px] text-emerald-700/70">기사님 수입 = 승객 팀들의 총 결제액이라, 팀이 많이 모일수록 늘어나요.</p>
      </div>

      {/* 승객 */}
      <div className="mt-3">
        <SeatGauge occupied={room.occupied} capacity={room.capacity} />
        {tooMany && <p className="mt-1 rounded-lg bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-600">🚫 승객 {room.occupied}명 · 내 차({seatCount}인승, 승객 {seats}명)로는 태울 수 없어요</p>}
        {mayGrow && !done && (
          <p className="mt-1 text-[11px] text-amber-600">
            ⚠️ 모집 중이라 승객이 더 들어올 수 있어요. 내 차 좌석(승객 {seats}명)을 넘으면 배정이 자동으로 취소돼요.
          </p>
        )}
      </div>

      {/* 참여자 약속 지킴률 */}
      <div className="mt-3 rounded-xl ring-1 ring-slate-200">
        <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2">
          <p className="text-xs font-bold text-slate-700">
            참여자 {room.members.length}팀 · {room.occupied}명
          </p>
          <p className="text-[11px] text-slate-500">
            평균 약속 지킴률 <b className="text-slate-800">{avg === null ? "기록 없음" : `${avg}%`}</b>
          </p>
        </div>
        <ul className="divide-y divide-slate-100">
          {room.members.map((m) => (
            <li key={m.userId} className="flex items-center gap-2 px-3 py-2 text-xs">
              <span className="min-w-0 flex-1 truncate font-semibold">
                {m.name}
                {m.isHost && <span className="ml-1 rounded bg-amber-100 px-1 text-[10px] font-bold text-amber-700">방장</span>}
                <span className="ml-1 font-normal text-slate-400">
                  {m.teamSize}명
                  {m.maleCount + m.femaleCount > 0 && ` (${[m.maleCount && `남${m.maleCount}`, m.femaleCount && `여${m.femaleCount}`].filter(Boolean).join(" ")})`}
                  {m.luggageLarge + m.luggageSmall > 0 && ` · 🧳${luggageText(m)}`}
                </span>
                {((m.originName && m.originName !== room.originName) || (m.destName && m.destName !== room.destName)) && (
                  <span className="block truncate text-[10px] font-normal text-sky-700">
                    📍 {m.originName ?? room.originName} → {m.destName ?? room.destName}
                  </span>
                )}
              </span>
              <TrustBadge trust={m.trust} showRides />
              <span className={`w-11 shrink-0 text-right text-[11px] font-semibold ${m.confirmed ? "text-emerald-600" : "text-slate-400"}`}>{m.confirmed ? "✅ 확정" : "대기"}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* 버튼 */}
      {room.assignment === "open" ? (
        <>
          {room.conflict && <p className="mt-3 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-600">⏰ {room.conflict}</p>}
          <button
            onClick={onAccept}
            disabled={busy || tooMany || !!room.conflict}
            className="mt-3 w-full rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white active:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-500"
          >
            {busy ? "처리하는 중…" : tooMany ? "좌석이 부족해요" : room.conflict ? "운행 시간이 겹쳐요" : "🚐 참여하기"}
          </button>
        </>
      ) : done ? (
        <button onClick={onChat} className="mt-3 w-full rounded-xl bg-white py-2.5 text-sm font-bold text-indigo-700 ring-1 ring-indigo-300">
          💬 채팅방 보기
        </button>
      ) : (
        <div className="mt-3 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button onClick={onChat} className="rounded-xl bg-white py-2.5 text-sm font-bold text-indigo-700 ring-1 ring-indigo-300 active:bg-indigo-50">
              💬 채팅
            </button>
            <button
              onClick={() => onConfirm(!room.driverConfirmed)}
              disabled={busy}
              className={`rounded-xl py-2.5 text-sm font-bold disabled:opacity-50 ${room.driverConfirmed ? "bg-slate-100 text-slate-600" : "bg-indigo-600 text-white active:bg-indigo-700"}`}
            >
              {room.driverConfirmed ? "↩️ 확정 취소" : "✅ 참여 확정"}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={onCancel}
              disabled={busy || !cancelable}
              className="rounded-xl bg-white py-2.5 text-sm font-bold text-rose-600 ring-1 ring-rose-200 disabled:text-slate-400 disabled:ring-slate-200"
            >
              배정 취소
            </button>
            <button
              onClick={onComplete}
              disabled={busy || !room.driverConfirmed || !completable}
              className="rounded-xl bg-slate-800 py-2.5 text-sm font-bold text-white disabled:bg-slate-200 disabled:text-slate-500"
            >
              🏁 운행 완료
            </button>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-400">
            {cancelable ? `· 출발 ${CANCEL_LOCK_MIN}분 전부터는 배정을 취소할 수 없어요.` : `· 출발 ${CANCEL_LOCK_MIN}분 전이라 배정을 취소할 수 없어요. 부득이하면 채팅으로 승객에게 알려 주세요.`}
            <br />
            {!room.driverConfirmed
              ? "· 참여 확정을 해야 운행 완료를 할 수 있어요."
              : !completable
                ? `· 운행 완료는 출발 시간(${formatTime(room.departAt)}) 이후에 할 수 있어요.`
                : "· 운행이 끝나면 운행 완료를 눌러 주세요."}
          </p>
        </div>
      )}
    </article>
  );
}

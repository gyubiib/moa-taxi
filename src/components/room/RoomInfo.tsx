"use client";
import { useMemo } from "react";
import MapView, { type MapMarker } from "@/components/MapView";
import { SeatGauge, StatusBadge, TrustBadge } from "@/components/ui";
import { useRoadRoute } from "@/components/useRoadRoute";
import { formatDateTime, relativeDeparture } from "@/lib/client";
import { GENDER_PREFS, genderKnown, luggageText } from "@/lib/companion";
import { formatMoney, formatRate } from "@/lib/fare";
import { hasWaypoints, straightKm } from "@/lib/route";
import type { RoomDetailDto } from "@/lib/types";
import { FarePanel } from "./FarePanel";

interface Props {
  room: RoomDetailDto;
  expanded: boolean;
  onToggle: () => void;
  fareFlash: boolean;
  onClose?: () => void; // 방장 모집 마감
  closing?: boolean;
}

/** 방 정보: 항상 보이는 요약 + 펼치면 지도·참여자·기사님·요금 */
export function RoomInfo({ room, expanded, onToggle, fareFlash, onClose, closing }: Props) {
  const left = room.capacity - room.occupied;
  // 팀마다 승하차 지점이 다르면 번호 붙은 경유지로, 같으면 출발·도착 두 지점으로 표시
  const stopsKey = room.stops.map((s) => `${s.kind}:${s.lat},${s.lng}:${s.teams.join("/")}`).join("|");
  const waypoints = hasWaypoints(room.stops);
  const markers = useMemo<MapMarker[]>(
    () =>
      room.stops.map((s) => ({
        lat: s.lat,
        lng: s.lng,
        kind: waypoints ? (s.kind === "pickup" ? "pickup" : "dropoff") : s.kind === "pickup" ? "origin" : "dest",
        text: waypoints ? `${s.order} ${s.kind === "pickup" ? "승차" : "하차"}` : undefined,
        label: `${s.order}. ${s.kind === "pickup" ? "승차" : "하차"}: ${s.name} (${s.teams.join(", ")})`,
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stopsKey],
  );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const points = useMemo(() => room.stops.map((s) => ({ lat: s.lat, lng: s.lng })), [stopsKey]);
  const road = useRoadRoute(points.length >= 2 ? points : null);
  const rule = GENDER_PREFS.find((g) => g.id === room.genderRule)!;
  const male = room.members.reduce((n, m) => n + m.maleCount, 0);
  const female = room.members.reduce((n, m) => n + m.femaleCount, 0);
  const unknown = room.members.filter((m) => !genderKnown(m)).reduce((n, m) => n + m.teamSize, 0);
  const showCloseCta = room.me.isHost && room.status === "RECRUITING" && room.allConfirmed;

  return (
    <section className="shrink-0 border-b border-slate-200 bg-white">
      {/* 요약 */}
      <button onClick={onToggle} className="block w-full px-4 pb-3 pt-2 text-left">
        <div className="flex items-center gap-1.5">
          <StatusBadge status={room.status} />
          {room.driver ? (
            <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs font-bold text-sky-700">기사님 배정 완료</span>
          ) : (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-500">기사님 배정 대기</span>
          )}
          {room.genderRule !== "ANY" && (
            <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-bold text-violet-700">
              {rule.icon} {rule.label}
            </span>
          )}
          <span className="ml-auto text-[11px] font-semibold text-amber-600">{relativeDeparture(room.departAt)}</span>
        </div>
        <p className="mt-1.5 text-xs font-semibold text-slate-500">
          🕐 {formatDateTime(room.departAt)} · {room.overseas ? "🌏" : "🇰🇷"} {room.regionName}
        </p>
        <p className="mt-0.5 text-[15px] font-extrabold leading-snug">
          <span className="text-blue-600">{room.originName}</span> <span className="text-slate-400">→</span>{" "}
          <span className="text-rose-600">{room.destName}</span>
          {waypoints && <span className="ml-1 align-middle text-[11px] font-bold text-slate-400">경유 {room.stops.length - 2}곳</span>}
        </p>
        <p className="mt-0.5 text-[11px] text-slate-500">
          👥 남 {male} · 여 {female}
          {unknown > 0 && ` · 미입력 ${unknown}`} · 🧳 {luggageText(room.luggage)}
        </p>
        <div className="mt-2">
          <SeatGauge occupied={room.occupied} capacity={room.capacity} />
          <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
            <span>
              참여 {room.members.length}팀 · 확정 {room.members.filter((m) => m.confirmed).length}팀
              {room.status === "RECRUITING" && ` · 남은 자리 ${left}`}
            </span>
            <span className={`rounded-md px-1.5 py-0.5 font-bold text-indigo-700 ${fareFlash ? "flash" : ""}`}>
              팀당 {formatMoney(room.fare.teamShare, room.fare.currency)}
              {room.fare.discountRate > 0 && ` · ${formatRate(room.fare.discountRate)} 할인`}
            </span>
          </div>
        </div>
        <p className="mt-1 text-center text-[11px] font-semibold text-slate-400">{expanded ? "접기 ▲" : "지도 · 참여자 · 요금 상세 보기 ▼"}</p>
      </button>

      {showCloseCta && onClose && (
        <div className="mx-4 mb-3 flex items-center gap-2 rounded-xl bg-indigo-50 p-2.5">
          <p className="flex-1 text-xs font-semibold text-indigo-900">모든 참여자가 확정했어요. 지금 인원으로 모집을 마감할까요?</p>
          <button onClick={onClose} disabled={closing} className="shrink-0 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">
            모집 마감
          </button>
        </div>
      )}

      {/* 상세 */}
      {expanded && (
        <div className="max-h-[52dvh] space-y-3 overflow-y-auto bg-slate-50 px-4 py-3">
          <div className="overflow-hidden rounded-xl ring-1 ring-slate-200">
            <MapView
              className="h-44"
              center={[room.originLat, room.originLng]}
              markers={markers}
              route={road.line}
              routeDashed={!road.road}
              fitKey={`${room.id}|${stopsKey}`}
            />
            <div className="bg-white px-3 py-1.5 text-[11px] text-slate-500">
              {road.road ? (
                <p>
                  🛣️ {waypoints ? `경유지 ${room.stops.length - 2}곳을 거치는 ` : ""}최단 도로 경로 약 {road.km}km · 약 {road.min}분
                  <span className="text-slate-400"> (교통 상황 미반영)</span>
                </p>
              ) : road.loading ? (
                <p>🛣️ 도로 경로를 불러오는 중…</p>
              ) : (
                <p>도로 경로를 불러오지 못해 직선으로 표시했어요 · 직선 약 {straightKm(points)}km</p>
              )}
              <p className="text-slate-400">요금은 방 출발지 → 도착지 예상 거리 약 {room.distanceKm}km 기준이에요.</p>
            </div>
            {waypoints && (
              <ol className="space-y-1 border-t border-slate-100 bg-white px-3 py-2">
                {room.stops.map((s) => (
                  <li key={`${s.kind}-${s.order}`} className="flex items-start gap-2 text-xs">
                    <span
                      className={`mt-px flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white ${
                        s.kind === "pickup" ? "bg-blue-600" : "bg-rose-600"
                      }`}
                    >
                      {s.order}
                    </span>
                    <span className="min-w-0">
                      <b className={s.kind === "pickup" ? "text-blue-700" : "text-rose-700"}>{s.kind === "pickup" ? "승차" : "하차"}</b>{" "}
                      <span className="font-semibold">{s.name}</span>
                      <span className="text-slate-400"> · {s.teams.join(", ")}</span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          {/* 기사님 */}
          <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
            <p className="mb-1.5 text-sm font-bold">🚐 기사님</p>
            {room.driver ? (
              <div className="flex items-center justify-between">
                <div>
                  <p className="flex items-center gap-1 text-sm font-semibold">
                    {room.driver.name} <TrustBadge trust={room.driver.trust} showRides driver />
                  </p>
                  <p className="text-xs text-slate-500">
                    {room.driver.carModel} · {room.driver.carNumber}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">아직 배정되지 않았어요. 기사님이 방을 수락하면 여기에 표시돼요.</p>
            )}
          </div>

          {/* 참여자 */}
          <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
            <p className="mb-1.5 text-sm font-bold">
              👥 참여자 {room.occupied}명 ({room.members.length}팀)
            </p>
            <ul className="flex flex-col divide-y divide-slate-100">
              {room.members.map((m) => {
                const pref = GENDER_PREFS.find((g) => g.id === m.genderPref)!;
                const ownPoints = [m.originName !== room.originName && `승차 ${m.originName}`, m.destName !== room.destName && `하차 ${m.destName}`].filter(
                  Boolean,
                );
                return (
                  <li key={m.userId} className="py-1.5">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-semibold">{m.name}</span>
                      {m.isHost && <span className="rounded bg-amber-100 px-1 text-[10px] font-bold text-amber-700">방장</span>}
                      <TrustBadge trust={m.trust} showRides />
                      <span className="ml-auto text-xs text-slate-500">{m.teamSize}명</span>
                      <span className={`w-14 text-right text-[11px] font-bold ${m.confirmed ? "text-emerald-600" : "text-slate-400"}`}>
                        {m.confirmed ? "✅ 확정" : "대기 중"}
                      </span>
                    </div>
                    <p className="mt-0.5 flex flex-wrap gap-x-2 text-[11px] text-slate-500">
                      <span>{genderKnown(m) ? [m.maleCount && `남${m.maleCount}`, m.femaleCount && `여${m.femaleCount}`].filter(Boolean).join(" ") : "성별 미입력"}</span>
                      {m.genderPref !== "ANY" && <span className="font-semibold text-violet-600">{pref.label} 선호</span>}
                      <span>🧳 {luggageText(m)}</span>
                      {ownPoints.length > 0 && <span className="text-slate-400">📍 {ownPoints.join(" · ")}</span>}
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>

          <FarePanel room={room} flash={fareFlash} />
        </div>
      )}
    </section>
  );
}

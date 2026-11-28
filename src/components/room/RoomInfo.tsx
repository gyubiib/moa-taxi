"use client";
import { useMemo } from "react";
import MapView, { type MapMarker } from "@/components/MapView";
import { SeatGauge, StatusBadge, TrustBadge } from "@/components/ui";
import { formatDateTime, relativeDeparture } from "@/lib/client";
import { formatMoney } from "@/lib/fare";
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
  const markers = useMemo<MapMarker[]>(
    () => [
      { lat: room.originLat, lng: room.originLng, kind: "origin", label: room.originName },
      { lat: room.destLat, lng: room.destLng, kind: "dest", label: room.destName },
    ],
    [room.originLat, room.originLng, room.destLat, room.destLng, room.originName, room.destName],
  );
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
          <span className="ml-auto text-[11px] font-semibold text-amber-600">{relativeDeparture(room.departAt)}</span>
        </div>
        <p className="mt-1.5 text-xs font-semibold text-slate-500">
          🕐 {formatDateTime(room.departAt)} · {room.overseas ? "🌏" : "🇰🇷"} {room.regionName}
        </p>
        <p className="mt-0.5 text-[15px] font-extrabold leading-snug">
          <span className="text-blue-600">{room.originName}</span> <span className="text-slate-400">→</span>{" "}
          <span className="text-rose-600">{room.destName}</span>
        </p>
        <div className="mt-2">
          <SeatGauge occupied={room.occupied} capacity={room.capacity} />
          <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
            <span>
              참여 {room.members.length}팀 · 확정 {room.members.filter((m) => m.confirmed).length}팀
              {room.status === "RECRUITING" && ` · 남은 자리 ${left}`}
            </span>
            <span className={`rounded-md px-1.5 py-0.5 font-bold text-indigo-700 ${fareFlash ? "flash" : ""}`}>
              1인당 {formatMoney(room.fare.perPerson, room.fare.currency)}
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
              className="h-40"
              center={[room.originLat, room.originLng]}
              markers={markers}
              route={[
                [room.originLat, room.originLng],
                [room.destLat, room.destLng],
              ]}
              fitKey={room.id}
            />
            <p className="bg-white px-3 py-1.5 text-[11px] text-slate-500">예상 거리 약 {room.distanceKm}km</p>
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
              {room.members.map((m) => (
                <li key={m.userId} className="flex items-center gap-2 py-1.5 text-sm">
                  <span className="font-semibold">{m.name}</span>
                  {m.isHost && <span className="rounded bg-amber-100 px-1 text-[10px] font-bold text-amber-700">방장</span>}
                  <TrustBadge trust={m.trust} showRides />
                  <span className="ml-auto text-xs text-slate-500">{m.teamSize}명</span>
                  <span className={`w-14 text-right text-[11px] font-bold ${m.confirmed ? "text-emerald-600" : "text-slate-400"}`}>
                    {m.confirmed ? "✅ 확정" : "대기 중"}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <FarePanel room={room} flash={fareFlash} />
        </div>
      )}
    </section>
  );
}

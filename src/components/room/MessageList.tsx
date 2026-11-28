"use client";
import { useMemo, useState } from "react";
import MapView from "@/components/MapView";
import { formatTime } from "@/lib/client";
import { haversineKm } from "@/lib/fare";
import type { MessageDto, RoomDetailDto } from "@/lib/types";

interface Props {
  messages: MessageDto[];
  room: RoomDetailDto;
  myId: string;
}

export function MessageList({ messages, room, myId }: Props) {
  const [viewer, setViewer] = useState<string | null>(null);

  return (
    <>
      <ul className="flex flex-col gap-2 px-3 py-3">
        {messages.map((m, i) => {
          if (m.type === "SYSTEM") {
            return (
              <li key={m.id} className="my-1 flex justify-center">
                <span className="max-w-[90%] rounded-full bg-slate-200/80 px-3 py-1 text-center text-[11px] text-slate-600">{m.text}</span>
              </li>
            );
          }
          const mine = m.user?.id === myId;
          const prev = messages[i - 1];
          const showName = !mine && (!prev || prev.type === "SYSTEM" || prev.user?.id !== m.user?.id);
          const isDriver = !!room.driver && m.user?.id === room.driver.id;
          const isHost = m.user?.id === room.hostId;

          return (
            <li key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
              {showName && (
                <span className="mb-0.5 ml-1 flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                  {m.user?.name ?? "알 수 없음"}
                  {isDriver && <span className="rounded bg-sky-100 px-1 text-[10px] font-bold text-sky-700">기사님</span>}
                  {isHost && <span className="rounded bg-amber-100 px-1 text-[10px] font-bold text-amber-700">방장</span>}
                </span>
              )}
              <div className={`flex max-w-[82%] items-end gap-1 ${mine ? "flex-row-reverse" : ""}`}>
                <Bubble m={m} mine={mine} room={room} onImage={setViewer} />
                <span className="shrink-0 pb-0.5 text-[10px] text-slate-400">{formatTime(m.createdAt)}</span>
              </div>
            </li>
          );
        })}
      </ul>

      {viewer && (
        <div className="fixed inset-0 z-[1800] flex items-center justify-center bg-black/85 p-4" onClick={() => setViewer(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={viewer} alt="사진 크게 보기" className="max-h-full max-w-full rounded-lg object-contain" />
          <button className="absolute right-4 top-4 rounded-full bg-white/20 px-3 py-1 text-white" aria-label="닫기">
            ✕
          </button>
        </div>
      )}
    </>
  );
}

function Bubble({ m, mine, room, onImage }: { m: MessageDto; mine: boolean; room: RoomDetailDto; onImage: (url: string) => void }) {
  if (m.type === "IMAGE" && m.imageUrl) {
    return (
      <button onClick={() => onImage(m.imageUrl!)} className="overflow-hidden rounded-2xl ring-1 ring-slate-200">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={m.imageUrl} alt="보낸 사진" className="block max-h-64 min-h-24 min-w-24 max-w-[220px] bg-slate-100 object-cover" loading="lazy" />
      </button>
    );
  }
  if (m.type === "LOCATION" && m.lat !== null && m.lng !== null) {
    return <LocationCard lat={m.lat} lng={m.lng} text={m.text} mine={mine} room={room} />;
  }
  return (
    <div
      className={`whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm leading-relaxed ${
        mine ? "rounded-br-md bg-indigo-600 text-white" : "rounded-bl-md bg-white text-slate-800 ring-1 ring-slate-200"
      }`}
    >
      {m.text}
    </div>
  );
}

function LocationCard({ lat, lng, text, mine, room }: { lat: number; lng: number; text: string | null; mine: boolean; room: RoomDetailDto }) {
  const markers = useMemo(() => [{ lat, lng, kind: "pin" as const }], [lat, lng]);
  const fromOrigin = haversineKm(lat, lng, room.originLat, room.originLng);
  const distText = fromOrigin < 1 ? `${Math.round(fromOrigin * 1000)}m` : `${fromOrigin.toFixed(1)}km`;
  return (
    <div className={`w-[220px] overflow-hidden rounded-2xl bg-white ring-1 ${mine ? "ring-indigo-300" : "ring-slate-200"}`}>
      <MapView className="h-28" center={[lat, lng]} zoom={16} markers={markers} interactive={false} fitKey={`${lat},${lng}`} />
      <div className="px-3 py-2">
        <p className="text-sm font-bold">📍 {text || "위치를 공유했어요"}</p>
        <p className="text-[11px] text-slate-500">
          출발지({room.originName})에서 약 {distText}
        </p>
        <a
          href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`}
          target="_blank"
          rel="noreferrer"
          className="mt-1 inline-block text-[11px] font-semibold text-indigo-600"
        >
          지도에서 크게 보기 ↗
        </a>
      </div>
    </div>
  );
}

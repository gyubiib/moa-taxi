"use client";
// 3번 채팅방: 출발 20분 전 콜 상태 안내 (급한 콜 중 / 배정 가능한 기사님 없음 → 시간 변경·방 취소)
import { useState } from "react";
import { toDateInput, toTimeInput } from "@/lib/client";
import { RESCHEDULE_MIN_AHEAD } from "@/lib/callRules";
import type { RoomDetailDto } from "@/lib/types";

export function CallBanner({ room, onReschedule, onCancel }: { room: RoomDetailDto; onReschedule: () => void; onCancel: () => void }) {
  if (room.call === "NONE") return null;
  const member = room.me.isMember;
  if (room.call === "URGENT") {
    return (
      <div className="flex shrink-0 items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800">
        <span className="text-base">🚨</span>
        <span>출발 20분 전까지 기사님이 없어 주변 기사님께 급한 콜을 보냈어요. 먼저 수락한 기사님이 배정돼요.</span>
      </div>
    );
  }
  return (
    <div className="shrink-0 border-b border-rose-200 bg-rose-50 px-4 py-2.5">
      <p className="text-xs font-semibold text-rose-700">😢 지금 배정 가능한 기사님이 없어요. 그사이 기사님이 수락하면 바로 배정돼요.</p>
      {member && (
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button onClick={onReschedule} className="rounded-lg bg-white py-2 text-xs font-bold text-slate-700 ring-1 ring-rose-200">
            🕐 출발 시간 변경
          </button>
          <button onClick={onCancel} className="rounded-lg bg-rose-600 py-2 text-xs font-bold text-white">
            🗑️ 방 취소
          </button>
        </div>
      )}
    </div>
  );
}

/** 출발 시간 바꾸기 시트 */
export function RescheduleSheet({
  current,
  busy,
  onSubmit,
  onClose,
}: {
  current: string;
  busy: boolean;
  onSubmit: (departAt: Date) => void;
  onClose: () => void;
}) {
  // 기본값: 지금 출발 시간과 "지금부터 최소 30분 뒤" 중 늦은 쪽, 10분 단위
  const [init] = useState(() => {
    const min = Date.now() + (RESCHEDULE_MIN_AHEAD + 10) * 60000;
    const d = new Date(Math.max(new Date(current).getTime(), min));
    d.setMinutes(Math.ceil(d.getMinutes() / 10) * 10, 0, 0);
    return d;
  });
  const [date, setDate] = useState(toDateInput(init));
  const [time, setTime] = useState(toTimeInput(init));

  return (
    <div className="fixed inset-0 z-[1200] flex items-end justify-center bg-black/40" onClick={onClose}>
      <div role="dialog" aria-label="출발 시간 변경" onClick={(e) => e.stopPropagation()} className="w-full max-w-[430px] rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <p className="text-lg font-extrabold">🕐 출발 시간 변경</p>
        <p className="mt-1 text-xs text-slate-500">
          지금부터 {RESCHEDULE_MIN_AHEAD}분 뒤 이후로 바꿀 수 있어요. 바꾸면 모든 팀의 참여 확정이 풀리고, 기사님을 다시 찾아요.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-slate-500">출발 날짜</span>
            <input
              type="date"
              value={date}
              min={toDateInput(new Date())}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-slate-500">출발 시간</span>
            <input
              type="time"
              value={time}
              step={600}
              onChange={(e) => setTime(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
            />
          </label>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button onClick={onClose} className="rounded-2xl bg-slate-100 py-3 font-bold text-slate-600">
            닫기
          </button>
          <button
            onClick={() => onSubmit(new Date(`${date}T${time}`))}
            disabled={busy || !date || !time}
            className="rounded-2xl bg-indigo-600 py-3 font-extrabold text-white disabled:opacity-50"
          >
            {busy ? "바꾸는 중…" : "이 시간으로 변경"}
          </button>
        </div>
      </div>
    </div>
  );
}

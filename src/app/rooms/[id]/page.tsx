"use client";
// ───────────────────────────────────────────────
// 3번 파트: 방 채팅 페이지
// 방 정보(시간·경로·인원·모집 현황·요금) + 실시간 채팅 + 참여 확정 / 위치공유 / 사진
// ───────────────────────────────────────────────
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { LocationPicker } from "@/components/room/LocationPicker";
import { MessageList } from "@/components/room/MessageList";
import { RoomInfo } from "@/components/room/RoomInfo";
import { useRoomSync } from "@/components/room/useRoomSync";
import { Stepper } from "@/components/Stepper";
import { Spinner, toast, useTick } from "@/components/ui";
import { useMe } from "@/components/useMe";
import { api, errorMessage, shrinkImage } from "@/lib/client";
import { formatMoney } from "@/lib/fare";
import { checkMessage } from "@/lib/moderation";
import type { MessageDto, RoomDetailDto } from "@/lib/types";

function RoomPageInner() {
  const { id } = useParams<{ id: string }>();
  const sp = useSearchParams();
  const router = useRouter();
  const me = useMe();
  useTick();

  const [joinSize, setJoinSize] = useState(() => Math.max(1, Number(sp.get("size")) || 1));
  const { room, setRoom, messages, mergeMessages, state, errorText, refresh } = useRoomSync(id, joinSize);

  const [expanded, setExpanded] = useState<boolean | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [acting, setActing] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [showLocation, setShowLocation] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [fareFlash, setFareFlash] = useState(false);
  const [blocked, setBlocked] = useState("");

  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const prevPerPerson = useRef<number | null>(null);
  const prevMsgCount = useRef(0);

  const canChat = !!room && (room.me.isMember || room.me.isDriver);
  const seatsLeft = room ? room.capacity - room.occupied : 0;
  const effSize = Math.max(1, Math.min(joinSize, seatsLeft || 1));

  // 참여 인원을 바꾸면 요금 미리보기를 바로 다시 계산
  useEffect(() => {
    refresh();
  }, [joinSize, refresh]);
  // 참여 전에는 정보를 펼쳐서, 참여 후에는 접어서 채팅을 넓게
  const isExpanded = expanded ?? !canChat;

  // 인원이 바뀌어 1인당 금액이 달라지면 알려준다
  useEffect(() => {
    if (!room) return;
    const cur = room.fare.perPerson;
    const prev = prevPerPerson.current;
    prevPerPerson.current = cur;
    if (prev !== null && prev !== cur && room.me.isMember) {
      toast(`인원이 바뀌어 1인당 금액이 ${formatMoney(prev, room.fare.currency)} → ${formatMoney(cur, room.fare.currency)}로 바뀌었어요`);
      setFareFlash(true);
      const t = setTimeout(() => setFareFlash(false), 1500);
      return () => clearTimeout(t);
    }
  }, [room]);

  // 새 메시지가 오면 아래로 스크롤 (사용자가 위로 올려 보고 있으면 그대로 둔다)
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || messages.length === prevMsgCount.current) return;
    const first = prevMsgCount.current === 0;
    const last = messages[messages.length - 1];
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 160;
    if (first || nearBottom || last?.user?.id === me?.id) el.scrollTop = el.scrollHeight;
    prevMsgCount.current = messages.length;
  }, [messages, me?.id]);

  // 사진·지도 카드가 늦게 그려져 높이가 바뀌면 다시 맨 아래로
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      if (el.scrollHeight - el.scrollTop - el.clientHeight < 400) el.scrollTop = el.scrollHeight;
    });
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [canChat]);

  const origin = useMemo(
    () => (room ? { name: room.originName, lat: room.originLat, lng: room.originLng } : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [room?.originName, room?.originLat, room?.originLng],
  );

  /* ---------- 동작 ---------- */

  async function action(fn: () => Promise<{ room?: RoomDetailDto } | unknown>, success?: string) {
    if (acting) return;
    setActing(true);
    setMenuOpen(false);
    try {
      const res = (await fn()) as { room?: RoomDetailDto };
      if (res?.room) setRoom(res.room);
      if (success) toast(success);
      await refresh();
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setActing(false);
    }
  }

  const join = () =>
    action(async () => {
      const res = await api<{ room: RoomDetailDto }>(`/api/rooms/${id}/join`, { method: "POST", body: JSON.stringify({ teamSize: effSize }) });
      setExpanded(false);
      return res;
    }, "방에 참여했어요! 채팅으로 탑승 장소를 정해 보세요.");

  function toggleConfirm() {
    if (!room) return;
    const want = !room.me.confirmed;
    if (want && !window.confirm(`참여를 확정할까요?\n\n우리 팀 ${room.fare.teamSize}명 · 현재 기준 ${formatMoney(room.fare.teamPay, room.fare.currency)}\n확정 후 방을 나가려면 확정을 먼저 취소해야 해요.`)) return;
    action(
      () => api(`/api/rooms/${id}/confirm`, { method: "POST", body: JSON.stringify({ confirmed: want }) }),
      want ? "참여를 확정했어요 ✅" : "참여 확정을 취소했어요.",
    );
  }

  function toggleDriverConfirm() {
    if (!room?.driver) return;
    const want = !room.driver.confirmed;
    if (want && !window.confirm("이 방의 운행을 확정할까요?\n\n확정하면 승객들에게 알림이 가요.")) return;
    action(
      () => api(`/api/driver/rooms/${id}/confirm`, { method: "POST", body: JSON.stringify({ confirmed: want }) }),
      want ? "운행을 확정했어요 ✅" : "운행 확정을 취소했어요.",
    );
  }

  const closeRecruit = () => {
    if (!window.confirm("지금 인원으로 모집을 마감할까요? 마감하면 인원과 요금이 확정돼요.")) return;
    action(() => api(`/api/rooms/${id}/close`, { method: "POST" }), "모집을 마감했어요 🎉");
  };

  async function leave() {
    if (!window.confirm("방을 나갈까요?")) return;
    setMenuOpen(false);
    try {
      await api(`/api/rooms/${id}/leave`, { method: "POST" });
      toast("방에서 나왔어요.");
      router.push("/");
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  }

  async function sendText() {
    const body = text.trim();
    if (!body || sending) return;
    // 금지어는 보내기 전에 바로 안내 (서버에서도 한 번 더 막는다). 입력한 글은 고칠 수 있게 남겨 둔다
    const check = checkMessage(body);
    if (!check.ok) {
      setBlocked(check.message);
      toast(check.message, "error");
      return;
    }
    setSending(true);
    try {
      const { message } = await api<{ message: MessageDto }>(`/api/rooms/${id}/messages`, {
        method: "POST",
        body: JSON.stringify({ type: "TEXT", text: body }),
      });
      setText("");
      mergeMessages([message]);
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setSending(false);
    }
  }

  async function sendLocation(lat: number, lng: number, label: string) {
    try {
      const { message } = await api<{ message: MessageDto }>(`/api/rooms/${id}/messages`, {
        method: "POST",
        body: JSON.stringify({ type: "LOCATION", lat, lng, text: label }),
      });
      mergeMessages([message]);
    } catch (e) {
      toast(errorMessage(e), "error");
      throw e;
    }
  }

  async function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // 같은 사진을 다시 고를 수 있게
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast("사진 파일만 보낼 수 있어요.", "error");
      return;
    }
    setPhotoBusy(true);
    try {
      const blob = await shrinkImage(file);
      const form = new FormData();
      form.append("photo", blob, blob.type === "image/jpeg" ? "photo.jpg" : file.name);
      const { message } = await api<{ message: MessageDto }>(`/api/rooms/${id}/photos`, { method: "POST", body: form });
      mergeMessages([message]);
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setPhotoBusy(false);
    }
  }

  /* ---------- 화면 ---------- */

  if (state === "gone") {
    return (
      <Centered>
        <p className="text-4xl">🫥</p>
        <p className="mt-2 font-bold">방을 찾을 수 없어요</p>
        <p className="mt-1 text-sm text-slate-500">모든 참여자가 나가서 방이 사라졌을 수 있어요.</p>
        <Link href="/" className="mt-4 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white">
          메인으로
        </Link>
      </Centered>
    );
  }
  if (state === "error") {
    return (
      <Centered>
        <p className="text-4xl">⚠️</p>
        <p className="mt-2 font-bold">방 정보를 불러오지 못했어요</p>
        <p className="mt-1 text-sm text-slate-500">{errorText}</p>
        <button onClick={() => window.location.reload()} className="mt-4 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white">
          다시 시도
        </button>
      </Centered>
    );
  }
  if (!room || !me) {
    return (
      <div className="flex h-[100dvh] flex-col">
        <Spinner label="방에 들어가는 중…" />
      </div>
    );
  }

  const left = room.capacity - room.occupied;
  const recruiting = room.status === "RECRUITING";

  return (
    <div className="flex h-[100dvh] flex-col">
      {/* 상단 바 */}
      <header className="relative z-[1100] flex shrink-0 items-center gap-1 border-b border-slate-200 bg-white px-2 py-2.5">
        <button onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))} className="rounded-lg px-2 py-1 text-xl" aria-label="뒤로">
          ←
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">
            {room.originName} → {room.destName}
          </p>
          <p className="text-[11px] text-slate-500">
            {room.occupied}/{room.capacity}명 · {room.members.length}팀{room.driver ? " · 기사님 1" : ""}
          </p>
        </div>
        {(room.me.isMember || room.me.isHost) && (
          <div className="relative">
            <button onClick={() => setMenuOpen((v) => !v)} className="rounded-lg px-3 py-1 text-xl text-slate-600" aria-label="메뉴">
              ⋯
            </button>
            {menuOpen && (
              <>
                <div className="fixed inset-0" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 top-10 w-44 overflow-hidden rounded-xl bg-white text-sm shadow-xl ring-1 ring-slate-200">
                  {room.me.isHost && recruiting && (
                    <button onClick={closeRecruit} className="block w-full px-4 py-3 text-left hover:bg-slate-50">
                      🔒 모집 마감
                    </button>
                  )}
                  <button onClick={leave} className="block w-full px-4 py-3 text-left text-rose-600 hover:bg-slate-50">
                    🚪 방 나가기
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </header>

      <RoomInfo
        room={room}
        expanded={isExpanded}
        onToggle={() => setExpanded(!isExpanded)}
        fareFlash={fareFlash}
        onClose={closeRecruit}
        closing={acting}
      />

      {/* 채팅 */}
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto bg-slate-100">
        {canChat ? (
          <MessageList messages={messages} room={room} myId={me.id} />
        ) : (
          <div className="flex h-full min-h-40 flex-col items-center justify-center gap-1 p-6 text-center text-sm text-slate-500">
            <p className="text-3xl">💬</p>
            <p>방에 참여하면 동승자들과 채팅할 수 있어요.</p>
          </div>
        )}
      </div>

      {/* 하단 */}
      {canChat ? (
        <footer className="shrink-0 border-t border-slate-200 bg-white px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
          <div className="mb-2 grid grid-cols-3 gap-2">
            {room.me.isMember ? (
              <ActionButton
                onClick={toggleConfirm}
                disabled={acting || !recruiting}
                tone={room.me.confirmed || !recruiting ? "done" : "primary"}
                label={!recruiting ? "모집 완료" : room.me.confirmed ? "확정 취소" : "참여 확정"}
                icon={!recruiting ? "🔒" : room.me.confirmed ? "↩️" : "✅"}
              />
            ) : (
              // 기사님: 운행 확정 / 확정 취소 (4번 파트 API)
              <ActionButton
                onClick={toggleDriverConfirm}
                disabled={acting}
                tone={room.driver?.confirmed ? "done" : "primary"}
                label={room.driver?.confirmed ? "확정 취소" : "참여 확정"}
                icon={room.driver?.confirmed ? "↩️" : "✅"}
              />
            )}
            <ActionButton onClick={() => setShowLocation(true)} label="위치공유" icon="📍" />
            <ActionButton onClick={() => fileRef.current?.click()} disabled={photoBusy} label={photoBusy ? "보내는 중" : "사진"} icon="📷" />
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPhoto} />
          {blocked && <p className="mb-1.5 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-600">🚫 {blocked}</p>}
          <div className="flex items-end gap-2">
            <textarea
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (blocked) setBlocked("");
              }}
              onKeyDown={(e) => {
                // 한글 입력 조합 중 Enter는 무시해야 마지막 글자가 두 번 보내지지 않는다
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  sendText();
                }
              }}
              rows={1}
              maxLength={500}
              placeholder="만날 장소, 시간을 이야기해 보세요"
              className={`max-h-28 min-h-[42px] flex-1 resize-none rounded-2xl border bg-slate-50 ${blocked ? "border-rose-400" : "border-slate-300"} px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:bg-white`}
            />
            <button
              onClick={sendText}
              disabled={!text.trim() || sending}
              className="h-[42px] shrink-0 rounded-2xl bg-indigo-600 px-4 text-sm font-bold text-white disabled:opacity-40"
            >
              전송
            </button>
          </div>
        </footer>
      ) : (
        <footer className="shrink-0 border-t border-slate-200 bg-white px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          {me.role === "DRIVER" ? (
            <p className="py-2 text-center text-sm text-slate-500">기사님은 4번 파트(기사님 페이지)에서 방을 수락할 수 있어요.</p>
          ) : !recruiting ? (
            <p className="py-2 text-center text-sm text-slate-500">모집이 완료된 방이에요.</p>
          ) : left <= 0 ? (
            <p className="py-2 text-center text-sm text-slate-500">자리가 모두 찼어요.</p>
          ) : (
            <>
              <div className="mb-2 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold">우리 팀 인원</p>
                  <p className="text-[11px] text-slate-500">남은 자리 {left}개</p>
                </div>
                <Stepper value={effSize} min={1} max={left} onChange={setJoinSize} />
              </div>
              <button
                onClick={join}
                disabled={acting}
                className="w-full rounded-2xl bg-indigo-600 py-3.5 font-extrabold text-white shadow-lg shadow-indigo-200 disabled:opacity-50"
              >
                {effSize}명으로 참여하기 · {formatMoney(room.fare.teamPay, room.fare.currency)}
              </button>
            </>
          )}
        </footer>
      )}

      {showLocation && origin && <LocationPicker origin={origin} onSend={sendLocation} onClose={() => setShowLocation(false)} />}
    </div>
  );
}

function ActionButton({
  onClick,
  label,
  icon,
  disabled,
  tone = "plain",
}: {
  onClick: () => void;
  label: string;
  icon: string;
  disabled?: boolean;
  tone?: "plain" | "primary" | "done";
}) {
  const color =
    tone === "primary" ? "bg-indigo-600 text-white" : tone === "done" ? "bg-slate-100 text-slate-500" : "bg-slate-100 text-slate-700";
  return (
    <button onClick={onClick} disabled={disabled} className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold transition active:scale-[0.98] disabled:opacity-60 ${color}`}>
      <span>{icon}</span>
      {label}
    </button>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex h-[100dvh] flex-col items-center justify-center p-6 text-center">{children}</div>;
}

export default function RoomPage() {
  return (
    <Suspense fallback={<Spinner label="방에 들어가는 중…" />}>
      <RoomPageInner />
    </Suspense>
  );
}

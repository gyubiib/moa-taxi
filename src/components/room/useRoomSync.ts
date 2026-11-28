"use client";
// 방 정보 + 채팅을 1.5초마다 새로 가져오는 훅 (실시간 갱신)
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ClientError } from "@/lib/client";
import type { MessageDto, RoomDetailDto } from "@/lib/types";

const POLL_MS = 1500;

export type RoomLoadState = "loading" | "ready" | "gone" | "error";

export function useRoomSync(roomId: string, prospectiveSize: number) {
  const [room, setRoom] = useState<RoomDetailDto | null>(null);
  const [messages, setMessages] = useState<MessageDto[]>([]);
  const [state, setState] = useState<RoomLoadState>("loading");
  const [errorText, setErrorText] = useState("");
  const lastId = useRef(0);
  const busy = useRef(false);
  const sizeRef = useRef(prospectiveSize);
  const canChatRef = useRef(false);

  useEffect(() => {
    sizeRef.current = prospectiveSize;
  }, [prospectiveSize]);

  /** 받은 메시지를 id 기준으로 합친다 (중복 제거) */
  const mergeMessages = useCallback((incoming: MessageDto[]) => {
    if (incoming.length === 0) return;
    setMessages((prev) => {
      const byId = new Map(prev.map((m) => [m.id, m]));
      for (const m of incoming) byId.set(m.id, m);
      return [...byId.values()].sort((a, b) => a.id - b.id);
    });
    lastId.current = Math.max(lastId.current, ...incoming.map((m) => m.id));
  }, []);

  const refresh = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const { room: r } = await api<{ room: RoomDetailDto }>(`/api/rooms/${roomId}?size=${sizeRef.current}`);
      setRoom(r);
      setState("ready");
      const canChat = r.me.isMember || r.me.isDriver;
      if (!canChat && canChatRef.current) {
        // 방에서 나가면 채팅 기록을 비운다
        setMessages([]);
        lastId.current = 0;
      }
      canChatRef.current = canChat;
      if (canChat) {
        const { messages: list } = await api<{ messages: MessageDto[] }>(`/api/rooms/${roomId}/messages?after=${lastId.current}`);
        mergeMessages(list);
      }
    } catch (e) {
      if (e instanceof ClientError && e.status === 404) {
        setState("gone");
      } else if (e instanceof ClientError && e.status === 401) {
        /* 로그인 화면으로 이동 중 */
      } else {
        // 일시적인 네트워크 오류는 다음 주기에 다시 시도. 처음 로딩이 실패한 경우만 에러 화면.
        setState((s) => (s === "loading" ? "error" : s));
        setErrorText(e instanceof Error ? e.message : "불러오지 못했어요.");
      }
    } finally {
      busy.current = false;
    }
  }, [roomId, mergeMessages]);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, POLL_MS);
    return () => clearInterval(t);
  }, [refresh]);

  return { room, setRoom, messages, mergeMessages, state, errorText, refresh };
}

"use client";
// 브라우저 전용 유틸

export class ClientError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

interface ApiOptions extends RequestInit {
  /** 401이면 로그인 화면으로 보낼지 (기본 true) */
  redirectOn401?: boolean;
}

/** fetch 래퍼: 실패하면 서버가 준 한국어 메시지로 에러를 던진다 */
export async function api<T>(url: string, { redirectOn401 = true, ...init }: ApiOptions = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  let res: Response;
  try {
    res = await fetch(url, { ...init, headers, cache: "no-store" });
  } catch {
    throw new ClientError(0, "네트워크 연결을 확인해 주세요.");
  }
  if (res.status === 401 && redirectOn401) {
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/login?next=${next}`;
    throw new ClientError(401, "로그인이 필요해요.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ClientError(res.status, data?.error ?? "요청을 처리하지 못했어요.");
  return data as T;
}

export function errorMessage(e: unknown) {
  return e instanceof Error ? e.message : "알 수 없는 오류가 발생했어요.";
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

/** 12월 1일 (월) 오후 2:30 */
export function formatDateTime(iso: string) {
  const d = new Date(iso);
  const h = d.getHours();
  const ampm = h < 12 ? "오전" : "오후";
  const hh = h % 12 === 0 ? 12 : h % 12;
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS[d.getDay()]}) ${ampm} ${hh}:${mm}`;
}

/** 오후 2:30 */
export function formatTime(iso: string) {
  const d = new Date(iso);
  const h = d.getHours();
  return `${h < 12 ? "오전" : "오후"} ${h % 12 === 0 ? 12 : h % 12}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** 출발까지 남은 시간: "2시간 10분 후 출발" */
export function relativeDeparture(iso: string) {
  const diffMin = Math.round((new Date(iso).getTime() - Date.now()) / 60000);
  if (diffMin < -1) return "출발 시간이 지났어요";
  if (diffMin <= 1) return "곧 출발";
  const days = Math.floor(diffMin / 1440);
  const hours = Math.floor((diffMin % 1440) / 60);
  const mins = diffMin % 60;
  if (days > 0) return `${days}일 ${hours}시간 후 출발`;
  if (hours > 0) return `${hours}시간 ${mins}분 후 출발`;
  return `${mins}분 후 출발`;
}

/** 이미지를 최대 1280px JPEG로 줄인다 (실패하면 원본) */
export async function shrinkImage(file: File): Promise<Blob> {
  if (file.type === "image/gif") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    return blob ?? file;
  } catch {
    return file;
  }
}

/** 오늘 날짜 yyyy-mm-dd / 시각 HH:mm (브라우저 현지 시간) */
export function toDateInput(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function toTimeInput(d: Date) {
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

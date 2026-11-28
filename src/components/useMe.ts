"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { MeDto } from "@/lib/types";

/** 로그인한 사용자. 로그인이 안 되어 있으면 로그인 화면으로 이동한다 */
export function useMe() {
  const [me, setMe] = useState<MeDto | null>(null);
  useEffect(() => {
    let alive = true;
    api<{ user: MeDto }>("/api/auth/me")
      .then((r) => alive && setMe(r.user))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return me;
}

export async function logout() {
  await api("/api/auth/logout", { method: "POST" }).catch(() => {});
  window.location.href = "/login";
}

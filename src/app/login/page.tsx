"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { toast, TrustBadge } from "@/components/ui";
import type { Trust } from "@/lib/trust";
import { api, errorMessage } from "@/lib/client";

interface DemoAccount {
  key: string;
  name: string;
  role: string;
  trust: Trust;
}

const DEMO_LABEL: Record<string, string> = {
  "1-passenger-a": "승객 A",
  "2-passenger-b": "승객 B",
  "3-passenger-c": "승객 C",
  "4-driver": "기사님",
};

function safeNext(next: string | null) {
  // 외부 주소로 보내지 않도록 내부 경로만 허용
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

function LoginInner() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const [tab, setTab] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [demo, setDemo] = useState<DemoAccount[]>([]);

  useEffect(() => {
    api<{ accounts: DemoAccount[] }>("/api/auth/demo", { redirectOn401: false })
      .then((r) => setDemo(r.accounts))
      .catch(() => setDemo([]));
  }, []);

  async function go(promise: Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await promise;
      router.replace(next);
      router.refresh();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (tab === "login") {
      go(api("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }), redirectOn401: false }));
    } else {
      go(
        api("/api/auth/signup", { method: "POST", body: JSON.stringify({ email, password, name }), redirectOn401: false }).then(() =>
          toast(`${name}님, 가입을 환영해요! 🎉`),
        ),
      );
    }
  }

  return (
    <main className="flex flex-1 flex-col px-6 pb-10 pt-14">
      <div className="mb-8 text-center">
        <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-600 text-3xl shadow-lg shadow-indigo-200">🚐</div>
        <h1 className="text-3xl font-black tracking-tight text-indigo-700">MOA TAXI</h1>
        <p className="mt-1 text-sm text-slate-500">같은 방향 여행자와 벤티 한 대로, 택시비는 나눠서</p>
      </div>

      {/* 데모 계정 */}
      <section className="mb-6 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4">
        <p className="mb-3 text-sm font-bold text-indigo-900">⚡ 데모 계정으로 바로 로그인</p>
        {demo.length === 0 ? (
          <p className="text-xs text-slate-500">데모 계정을 불러오는 중이거나 없어요. (npm run db:reset)</p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {demo.map((d) => (
              <button
                key={d.key}
                disabled={busy}
                onClick={() => go(api("/api/auth/demo", { method: "POST", body: JSON.stringify({ key: d.key }), redirectOn401: false }))}
                className="rounded-xl bg-white px-3 py-2.5 text-left shadow-sm ring-1 ring-indigo-100 transition active:scale-[0.98] disabled:opacity-50"
              >
                <div className="text-[11px] font-bold text-indigo-600">{DEMO_LABEL[d.key] ?? (d.role === "DRIVER" ? "기사님" : "승객")}</div>
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-sm font-semibold">{d.name}</span>
                  <TrustBadge trust={d.trust} driver={d.role === "DRIVER"} />
                </div>
              </button>
            ))}
          </div>
        )}
        <p className="mt-2 text-[11px] text-slate-500">창 두 개로 서로 다른 계정에 로그인하면 실시간 채팅을 시연할 수 있어요.</p>
      </section>

      {/* 이메일 로그인 / 회원가입 */}
      <div className="mb-4 grid grid-cols-2 rounded-xl bg-slate-200 p-1 text-sm font-semibold">
        {(["login", "signup"] as const).map((t) => (
          <button
            key={t}
            onClick={() => {
              setTab(t);
              setError("");
            }}
            className={`rounded-lg py-2 transition ${tab === t ? "bg-white text-slate-900 shadow" : "text-slate-500"}`}
          >
            {t === "login" ? "로그인" : "회원가입"}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="flex flex-col gap-3">
        {tab === "signup" && (
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="이름 (닉네임, 2~12자)"
            maxLength={12}
            className="rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-indigo-500"
            required
          />
        )}
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="이메일"
          autoComplete="email"
          className="rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-indigo-500"
          required
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={tab === "signup" ? "비밀번호 (6자 이상)" : "비밀번호"}
          autoComplete={tab === "signup" ? "new-password" : "current-password"}
          className="rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-indigo-500"
          required
        />
        {error && <p className="text-sm font-medium text-rose-600">{error}</p>}
        <button
          disabled={busy}
          className="mt-1 rounded-xl bg-indigo-600 py-3.5 font-bold text-white shadow-md shadow-indigo-200 transition active:scale-[0.99] disabled:opacity-50"
        >
          {busy ? "잠시만요…" : tab === "login" ? "로그인" : "가입하고 시작하기"}
        </button>
      </form>
      <p className="mt-4 text-center text-xs text-slate-400">데모 계정 비밀번호는 모두 moa1234 (예: a@moa.taxi)</p>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginInner />
    </Suspense>
  );
}

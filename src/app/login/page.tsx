"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { toast, TrustBadge } from "@/components/ui";
import type { Trust } from "@/lib/trust";
import { api, errorMessage } from "@/lib/client";
import { SeatStepper } from "@/components/driver/SeatStepper";
import { checkCarModel, checkCarNumber, checkLicense } from "@/lib/driver";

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
  // 4번 파트: 기사님 가입 (체크하면 기사님용 가입 API로 보낸다. 승객 가입은 그대로)
  const [asDriver, setAsDriver] = useState(false);
  const [licenseNo, setLicenseNo] = useState("");
  const [carModel, setCarModel] = useState("");
  const [carNumber, setCarNumber] = useState("");
  const [seatCount, setSeatCount] = useState(7);
  const [signupCode, setSignupCode] = useState("");

  useEffect(() => {
    api<{ accounts: DemoAccount[] }>("/api/auth/demo", { redirectOn401: false })
      .then((r) => setDemo(r.accounts))
      .catch(() => setDemo([]));
  }, []);

  async function go(promise: Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      const res = (await promise) as { user?: { role?: string } } | undefined;
      // 기사님 계정은 따로 가려는 곳이 없으면 기사님 페이지로 (4번 파트)
      router.replace(res?.user?.role === "DRIVER" && next === "/" ? "/driver" : next);
      router.refresh();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (tab === "signup" && asDriver) {
      const err = checkLicense(licenseNo) ?? checkCarModel(carModel) ?? checkCarNumber(carNumber);
      if (err) {
        setError(err);
        return;
      }
      go(
        api<{ user: { role: string } }>("/api/driver/signup", {
          method: "POST",
          body: JSON.stringify({ email, password, name, licenseNo, carModel, carNumber, seatCount, signupCode }),
          redirectOn401: false,
        }).then((r) => {
          toast(`${name} 기사님, 가입을 환영해요! 🚐`);
          return r;
        }),
      );
      return;
    }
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
        {tab === "signup" && (
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
              <input type="checkbox" checked={asDriver} onChange={(e) => setAsDriver(e.target.checked)} className="h-4 w-4 accent-indigo-600" />
              🚐 기사님으로 가입할게요
            </label>
            {asDriver && (
              <div className="mt-3 flex flex-col gap-2">
                <p className="text-[11px] text-slate-500">택시운전 자격 정보와 차량 정보를 확인한 뒤 기사님 계정이 만들어져요.</p>
                <input value={licenseNo} onChange={(e) => setLicenseNo(e.target.value)} placeholder="택시운전 자격증 번호 (예: 11-23-012345)" inputMode="numeric" className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500" required />
                <div className="grid grid-cols-2 gap-2">
                  <input value={carModel} onChange={(e) => setCarModel(e.target.value)} placeholder="차종 (예: 스타리아)" maxLength={30} className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500" required />
                  <input value={carNumber} onChange={(e) => setCarNumber(e.target.value)} placeholder="차량번호 (서울 12바 3456)" maxLength={20} className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500" required />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-600">차량 인승 (운전석 포함)</span>
                  <SeatStepper value={seatCount} onChange={setSeatCount} />
                </div>
                <input value={signupCode} onChange={(e) => setSignupCode(e.target.value)} placeholder="기사님 가입 코드" className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500" required />
                <p className="text-[11px] text-slate-400">가입 코드는 운영팀에서 받아요. (데모: MOA-DRIVER)</p>
              </div>
            )}
          </div>
        )}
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

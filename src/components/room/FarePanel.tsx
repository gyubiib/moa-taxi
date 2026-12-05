"use client";
import { formatMoney, formatRate } from "@/lib/fare";
import { getRegion } from "@/lib/regions";
import type { RoomDetailDto } from "@/lib/types";

/** 요금 상세: 원래 요금 / 총 결제액(기사님 수입) / 팀당 / 우리 팀 인당 / 할인율 */
export function FarePanel({ room, flash }: { room: RoomDetailDto; flash: boolean }) {
  const f = room.fare;
  const overseas = room.overseas;
  const money = (v: number) => formatMoney(v, f.currency);
  const krw = (v: number) => (overseas ? <span className="ml-1 text-[11px] font-normal text-slate-400">≈ {formatMoney(v, "KRW")}</span> : null);
  const preview = !room.me.isMember;

  return (
    <div className={`rounded-xl bg-white p-3 ring-1 ring-slate-200 ${flash ? "flash" : ""}`}>
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-bold">💰 요금 {preview && <span className="text-xs font-medium text-indigo-600">(내가 참여하면)</span>}</p>
        {overseas && <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-700">현지 통화 {f.currency}</span>}
      </div>
      <dl className="flex flex-col gap-1.5 text-sm">
        <Row label="원래 요금 (혼자 탈 때)" value={<>{money(f.original)}{krw(f.krw.original)}</>} />
        <Row label={`총 결제액 (${f.teamCount}팀 · ${f.totalPeople}명)`} value={<>{money(f.total)}{krw(f.krw.total)}</>} />
        <div className="my-1 border-t border-dashed border-slate-200" />
        <Row label="팀당 결제액" strong value={<>{money(f.teamShare)}{krw(f.krw.teamShare)}</>} />
        <Row label={`우리 팀 인당 금액 (${f.teamSize}명)`} strong value={<>{money(f.perPerson)}{krw(f.krw.perPerson)}</>} />
        <Row label="우리 팀 실제 결제액" value={<>{money(f.teamPay)}{krw(f.krw.teamPay)}</>} />
      </dl>
      {f.discountRate > 0 ? (
        <p className="mt-2 rounded-lg bg-emerald-50 px-2.5 py-2 text-xs font-bold text-emerald-700">
          🎉 할인율 {formatRate(f.discountRate)} · 혼자 탔을 때보다 우리 팀 {money(f.savings)}
          {overseas && ` (≈ ${formatMoney(f.krw.savings, "KRW")})`} 절약!
        </p>
      ) : (
        <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-2 text-xs text-slate-500">지금은 한 팀뿐이라 할인이 없어요. 다른 팀이 들어오면 팀당 금액이 내려가요.</p>
      )}
      <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
        총 결제액 = 원래 요금 × (1.35 + 0.25 × 팀 수 − 0.05 × 총인원)을 팀 수로 똑같이 나눠요(팀 인원과 상관없이 같은 금액). 인당 금액은{" "}
        {formatMoney(getRegion(room.regionId)?.fare.roundUnit ?? 100, f.currency)} 단위로 올림해요. 팀이 바뀌면 자동으로 다시 계산돼요.
        {overseas && " 원화는 고정 환율로 환산한 참고 금액이에요."}
      </p>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: React.ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <dt className={strong ? "font-semibold text-slate-800" : "text-slate-500"}>{label}</dt>
      <dd className={`text-right ${strong ? "text-base font-extrabold text-indigo-700" : "font-medium"}`}>{value}</dd>
    </div>
  );
}

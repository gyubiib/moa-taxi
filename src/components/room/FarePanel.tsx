"use client";
import { formatMoney } from "@/lib/fare";
import { getRegion } from "@/lib/regions";
import type { RoomDetailDto } from "@/lib/types";

/** 요금 상세: 원래 요금 / 기사님 수입 / 1인당 / 우리 팀 / 절약액 */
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
        <Row label="원래 요금 (단독 운행)" value={<>{money(f.original)}{krw(f.krw.original)}</>} />
        <Row label="기사님 운행 수입 (+30% 프로모션)" value={<>{money(f.driverRevenue)}{krw(f.krw.driverRevenue)}</>} />
        <Row label={`차량 전체 인원`} value={`${f.totalPeople}명`} />
        <div className="my-1 border-t border-dashed border-slate-200" />
        <Row label="1인당 금액" strong value={<>{money(f.perPerson)}{krw(f.krw.perPerson)}</>} />
        <Row label={`우리 팀 부담액 (${f.teamSize}명)`} strong value={<>{money(f.teamPay)}{krw(f.krw.teamPay)}</>} />
      </dl>
      {f.savings > 0 ? (
        <p className="mt-2 rounded-lg bg-emerald-50 px-2.5 py-2 text-xs font-bold text-emerald-700">
          🎉 혼자 탔을 때보다 {money(f.savings)}
          {overseas && ` (≈ ${formatMoney(f.krw.savings, "KRW")})`} 절약!
        </p>
      ) : (
        <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-2 text-xs text-slate-500">동승자가 늘어날수록 1인당 금액이 내려가요.</p>
      )}
      <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
        기사님 수입 = 원래 요금 × 1.3을 탑승 인원 수로 나눠요(1인당 {formatMoney(getRegion(room.regionId)?.fare.roundUnit ?? 100, f.currency)} 단위 올림). 인원이 바뀌면 자동으로 다시
        계산돼요.{overseas && " 원화는 고정 환율로 환산한 참고 금액이에요."}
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

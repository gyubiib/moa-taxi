"use client";
// 출발지·도착지 입력 칸: 이름을 입력하고 Enter(또는 🔍)를 누르면 검색 결과에서 고른다.
// (OpenStreetMap 검색 규칙상 글자를 칠 때마다 자동완성하지 않는다)
import { useState } from "react";
import { api, errorMessage } from "@/lib/client";

export interface PickedPlace {
  name: string;
  address?: string;
  lat: number;
  lng: number;
}

interface Props {
  kind: "origin" | "dest";
  active: boolean;
  value: PickedPlace | null;
  onActivate: () => void;
  onPick: (p: PickedPlace) => void;
  onClear: () => void;
}

export function PlaceSearchField({ kind, active, value, onActivate, onPick, onClear }: Props) {
  const isOrigin = kind === "origin";
  const [query, setQuery] = useState(value?.name ?? "");
  const [results, setResults] = useState<PickedPlace[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function search() {
    const q = query.trim();
    if (q.length < 2) {
      setError("두 글자 이상 입력해 주세요.");
      setResults(null);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const { places } = await api<{ places: PickedPlace[] }>(`/api/geocode?q=${encodeURIComponent(q)}`);
      setResults(places);
    } catch (e) {
      setResults(null);
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  const close = () => {
    setResults(null);
    setError("");
  };

  return (
    <div className="relative">
      <div
        onClick={onActivate}
        className={`flex items-center gap-2 rounded-xl border px-3 py-1 pr-10 transition ${
          active ? (isOrigin ? "border-blue-500 bg-blue-50/40" : "border-rose-500 bg-rose-50/40") : "border-slate-200"
        }`}
      >
        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${isOrigin ? "bg-blue-600" : "bg-rose-600"}`} />
        <span className="w-8 shrink-0 text-xs font-bold text-slate-500">{isOrigin ? "출발" : "도착"}</span>
        <input
          value={query}
          onFocus={onActivate}
          onChange={(e) => {
            setQuery(e.target.value);
            if (value) onClear(); // 글자를 고치면 이전 선택은 취소
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) {
              e.preventDefault();
              search();
            }
            if (e.key === "Escape") close();
          }}
          enterKeyHint="search"
          placeholder={isOrigin ? "출발지 검색 또는 지도에서 선택" : "도착지 검색 또는 지도에서 선택"}
          className="min-w-0 flex-1 bg-transparent py-2 text-sm font-semibold outline-none placeholder:font-normal placeholder:text-slate-400"
        />
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onActivate();
            search();
          }}
          disabled={loading}
          aria-label={`${isOrigin ? "출발지" : "도착지"} 검색`}
          className="shrink-0 rounded-lg px-1.5 py-1 text-base disabled:opacity-40"
        >
          {loading ? <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600 align-middle" /> : "🔍"}
        </button>
      </div>

      {value?.address && !results && <p className="mt-0.5 truncate pl-3 text-[11px] text-slate-400">{value.address}</p>}
      {error && <p className="mt-1 pl-3 text-xs text-rose-600">{error}</p>}

      {results && (
        <div className="absolute inset-x-0 top-full z-[1200] mt-1 overflow-hidden rounded-xl bg-white shadow-xl ring-1 ring-slate-200">
          {results.length === 0 ? (
            <p className="px-4 py-3 text-xs leading-relaxed text-slate-500">
              검색 결과가 없어요. 다른 이름으로 검색하거나 지도를 눌러 선택해 주세요.
              <br />
              해외 장소는 영어로 검색하면 더 잘 찾아져요 (예: Khao San Road).
            </p>
          ) : (
            <ul className="max-h-64 overflow-y-auto">
              {results.map((p, i) => (
                <li key={`${p.lat},${p.lng},${i}`}>
                  <button
                    type="button"
                    onClick={() => {
                      close();
                      onPick(p);
                    }}
                    className="block w-full border-b border-slate-100 px-4 py-2.5 text-left active:bg-slate-50"
                  >
                    <p className="truncate text-sm font-semibold">{p.name}</p>
                    {p.address && <p className="truncate text-[11px] text-slate-500">{p.address}</p>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button type="button" onClick={close} className="block w-full bg-slate-50 py-2 text-xs font-semibold text-slate-500">
            닫기
          </button>
        </div>
      )}
    </div>
  );
}

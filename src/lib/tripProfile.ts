"use client";
// 1번 메인에서 입력한 여정·팀 정보를 브라우저(sessionStorage)에 저장해 3번 채팅방에서 참여할 때 다시 쓴다
import { isGenderPref, LUGGAGE_MAX, prefAllowedFor, type GenderPref } from "./companion";
import { SERVICE_CONFIG } from "./regions";

export const TRIP_FORM_KEY = "moa:search-form:v3";

export interface TripPlace {
  name: string;
  lat: number;
  lng: number;
}

export interface TripForm {
  origin: TripPlace | null;
  dest: TripPlace | null;
  date: string;
  time: string;
  maleCount: number;
  femaleCount: number;
  genderPref: GenderPref;
  luggageLarge: number;
  luggageSmall: number;
}

function isPlace(v: unknown): v is TripPlace {
  const p = v as TripPlace;
  return !!p && typeof p.name === "string" && Number.isFinite(p.lat) && Number.isFinite(p.lng);
}

const clampInt = (v: unknown, max: number) => (Number.isInteger(v) ? Math.min(Math.max(v as number, 0), max) : 0);

/** 저장된 값을 읽는다. 없거나 깨졌으면 null */
export function loadTripForm(): Partial<TripForm> | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(TRIP_FORM_KEY) ?? "null") as Partial<TripForm> | null;
    if (!saved || typeof saved !== "object") return null;
    const cap = SERVICE_CONFIG.vehicleCapacity;
    const out: Partial<TripForm> = {};
    if (isPlace(saved.origin)) out.origin = saved.origin;
    if (isPlace(saved.dest)) out.dest = saved.dest;
    if (typeof saved.date === "string" && saved.date) out.date = saved.date;
    if (typeof saved.time === "string" && saved.time) out.time = saved.time;
    out.maleCount = clampInt(saved.maleCount, cap);
    out.femaleCount = clampInt(saved.femaleCount, cap - out.maleCount);
    out.genderPref = isGenderPref(saved.genderPref) && prefAllowedFor(saved.genderPref, out as TripForm) ? saved.genderPref : "ANY";
    out.luggageLarge = clampInt(saved.luggageLarge, LUGGAGE_MAX);
    out.luggageSmall = clampInt(saved.luggageSmall, LUGGAGE_MAX);
    return out;
  } catch {
    return null;
  }
}

export function saveTripForm(form: TripForm) {
  try {
    sessionStorage.setItem(TRIP_FORM_KEY, JSON.stringify(form));
  } catch {
    /* 저장소를 못 쓰면 무시 */
  }
}

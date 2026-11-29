// 4번 파트: 기사님 차 설정 (차종·차량번호·인승·운행 지역)
// GET  → { settings: DriverSettingsDto }
// PATCH body: { carModel?, carNumber?, seatCount?, serviceCity?: string|null, serviceDistrict?: string|null }
import { ApiError, handle, json, readJson } from "@/lib/api";
import { db } from "@/lib/db";
import { checkCarModel, checkCarNumber, checkSeatCount } from "@/lib/driver";
import { findCity, findDistrict } from "@/lib/driverAreas";
import { requireDriver, toDriverSettings } from "@/lib/driverServer";

export const GET = handle(async () => {
  const user = await requireDriver();
  return json({ settings: toDriverSettings(user) });
});

interface Body {
  carModel?: string;
  carNumber?: string;
  seatCount?: number;
  serviceCity?: string | null;
  serviceDistrict?: string | null;
}

export const PATCH = handle(async (req: Request) => {
  const user = await requireDriver();
  const b = await readJson<Body>(req);
  const data: Record<string, string | number | null> = {};

  if (b.carModel !== undefined) {
    const err = checkCarModel(String(b.carModel));
    if (err) throw new ApiError(400, err);
    data.carModel = String(b.carModel).trim();
  }
  if (b.carNumber !== undefined) {
    const err = checkCarNumber(String(b.carNumber));
    if (err) throw new ApiError(400, err);
    data.carNumber = String(b.carNumber).trim();
  }
  if (b.seatCount !== undefined) {
    const n = Number(b.seatCount);
    const err = checkSeatCount(n);
    if (err) throw new ApiError(400, err);
    data.seatCount = n;
  }
  if (b.serviceCity !== undefined) {
    const city = b.serviceCity ? String(b.serviceCity) : null;
    if (city && !findCity(city)) throw new ApiError(400, "운행 도시를 다시 선택해 주세요.");
    const district = b.serviceDistrict ? String(b.serviceDistrict) : null;
    if (district && !findDistrict(city, district)) throw new ApiError(400, "운행 구를 다시 선택해 주세요.");
    data.serviceCity = city;
    data.serviceDistrict = city ? district : null;
  }

  const updated = await db.user.update({ where: { id: user.id }, data });
  return json({ settings: toDriverSettings(updated) });
});

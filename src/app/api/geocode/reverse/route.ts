import { ApiError, handle, json, requireUser } from "@/lib/api";
import { reversePlace } from "@/lib/geocode";

/** 좌표 → 장소 이름: GET /api/geocode/reverse?lat=&lng= → { place: GeoPlace | null } */
export const GET = handle(async (req: Request) => {
  await requireUser();
  const sp = new URL(req.url).searchParams;
  const lat = Number(sp.get("lat"));
  const lng = Number(sp.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    throw new ApiError(400, "좌표가 올바르지 않아요.");
  }
  try {
    return json({ place: await reversePlace(lat, lng) });
  } catch {
    // 이름을 못 가져와도 좌표로는 계속 쓸 수 있으므로 null
    return json({ place: null });
  }
});

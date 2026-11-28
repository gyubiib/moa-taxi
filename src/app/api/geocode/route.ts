import { ApiError, handle, json, requireUser } from "@/lib/api";
import { searchPlaces } from "@/lib/geocode";

/** 장소 검색: GET /api/geocode?q=제주공항 → { places: GeoPlace[] } */
export const GET = handle(async (req: Request) => {
  await requireUser();
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim();
  if (q.length < 2) throw new ApiError(400, "검색어를 두 글자 이상 입력해 주세요.");
  if (q.length > 80) throw new ApiError(400, "검색어가 너무 길어요.");
  try {
    return json({ places: await searchPlaces(q) });
  } catch {
    throw new ApiError(502, "장소 검색 서버에 연결하지 못했어요. 지도를 눌러 위치를 골라 주세요.");
  }
});

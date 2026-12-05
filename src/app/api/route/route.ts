import { ApiError, handle, json, requireUser } from "@/lib/api";
import { roadRoute } from "@/lib/osrm";

/**
 * 실제 도로 경로: GET /api/route?pts=lat,lng;lat,lng;...  (2~16개 지점, 들르는 순서대로)
 * 응답: { route: { coords, km, min } | null } — 경로 서버가 응답하지 않으면 null (화면은 직선으로 대신 그림)
 */
export const GET = handle(async (req: Request) => {
  await requireUser();
  const raw = new URL(req.url).searchParams.get("pts") ?? "";
  const points = raw.split(";").map((pair) => {
    const [lat, lng] = pair.split(",").map(Number);
    return { lat, lng };
  });
  const valid = points.every((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180);
  if (!valid || points.length < 2 || points.length > 16) throw new ApiError(400, "경로 지점이 올바르지 않아요.");
  try {
    return json({ route: await roadRoute(points) });
  } catch (e) {
    console.warn("[route] 도로 경로를 가져오지 못해 직선으로 표시합니다:", e instanceof Error ? e.message : e);
    return json({ route: null });
  }
});

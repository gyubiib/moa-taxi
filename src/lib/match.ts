// 방 조건 매칭 (임시 방 목록 / 2번 파트에서 재사용 가능)
import { haversineKm } from "./fare";
import { SERVICE_CONFIG } from "./regions";

export interface TripQuery {
  regionId: string;
  originLat: number;
  originLng: number;
  destLat: number;
  destLng: number;
  departAt: Date;
  teamSize: number;
}

export interface RoomLike {
  regionId: string;
  originLat: number;
  originLng: number;
  destLat: number;
  destLng: number;
  departAt: Date;
  capacity: number;
  status: string;
  occupied: number; // 현재 탑승 인원 합계
}

/** 조건(같은 지역, ±30분, 출발지·도착지 각 3km 이내, 남은 좌석)에 맞는지 */
export function isMatch(room: RoomLike, q: TripQuery): boolean {
  if (room.regionId !== q.regionId) return false;
  if (room.status !== "RECRUITING") return false;
  if (room.capacity - room.occupied < q.teamSize) return false;
  const diffMin = Math.abs(room.departAt.getTime() - q.departAt.getTime()) / 60000;
  if (diffMin > SERVICE_CONFIG.matchTimeWindowMin) return false;
  if (haversineKm(room.originLat, room.originLng, q.originLat, q.originLng) > SERVICE_CONFIG.matchRadiusKm) return false;
  if (haversineKm(room.destLat, room.destLng, q.destLat, q.destLng) > SERVICE_CONFIG.matchRadiusKm) return false;
  return true;
}

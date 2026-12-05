// 1번 파트 자동매칭 추천 순서 (순수 함수, 단위 테스트: recommend.test.ts)
import { SERVICE_CONFIG } from "./regions";
import type { RoomDetailDto } from "./types";

export const RECOMMEND_LIMIT = 3;

export interface MatchInfo {
  originKm: number; // 내 출발지 ↔ 방 출발지 직선거리
  destKm: number;   // 내 도착지 ↔ 방 도착지 직선거리
  diffMin: number;  // 방 출발 시각 - 내 출발 시각 (분, 음수면 방이 더 이름)
}

export type RecommendedRoomDto = RoomDetailDto & { match: MatchInfo };

/**
 * 작을수록 잘 맞는 방.
 * 출발 시각 차이(±30분), 출발지·도착지 거리(3km)를 각각 0~1로 맞춰 더하고,
 * 사람이 많이 모인 방(팀이 많아 팀당 금액이 싼 방)을 조금 앞으로 당긴다.
 */
export function rankScore(m: MatchInfo, occupied: number, capacity: number): number {
  const time = Math.abs(m.diffMin) / SERVICE_CONFIG.matchTimeWindowMin;
  const place = (m.originKm + m.destKm) / SERVICE_CONFIG.matchRadiusKm;
  const fill = capacity > 0 ? occupied / capacity : 0;
  return time + place - 0.3 * fill;
}

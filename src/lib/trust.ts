// 신뢰 지표: 약속 지킴률
// 택시 합승에서 가장 큰 위험은 노쇼·지각이므로 "약속한 시간에 탑승했는가"를 보여준다.
// 약속 지킴률 = 제시간 탑승 횟수 ÷ 전체 탑승 횟수 (탑승 기록이 없으면 "첫 탑승")

export interface Trust {
  rideCount: number;   // 전체 탑승(기사님은 운행) 횟수
  onTimeCount: number; // 약속 시간에 맞춰 탑승한 횟수
}

/** 0~100 정수(%), 탑승 기록이 없으면 null */
export function promiseRate(t: Trust): number | null {
  if (!t.rideCount || t.rideCount <= 0) return null;
  const rate = (Math.min(t.onTimeCount, t.rideCount) / t.rideCount) * 100;
  return Math.floor(rate); // 100%는 한 번도 안 늦은 경우에만
}

export function trustOf(u: { rideCount: number; onTimeCount: number }): Trust {
  return { rideCount: u.rideCount, onTimeCount: u.onTimeCount };
}

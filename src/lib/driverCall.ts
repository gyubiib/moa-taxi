import "server-only";
// 출발 20분 전 콜 배정 (규칙: src/lib/callRules.ts)
// 따로 도는 예약 작업 없이, 채팅방·기사님 화면이 새로고침될 때(GET API) syncDriverCalls()로 확인한다.
import type { Prisma } from "@prisma/client";
import { canTakeCall, nextCallStep, URGENT_CALL_MIN, type CallDriver } from "./callRules";
import { db } from "./db";
import { resolveArea } from "./driverAreas";
import { estimateArrival } from "./eta";
import { occupiedOf, systemMessage } from "./rooms";

const MIN_INTERVAL_MS = 3000;
let lastRun = 0;
let running: Promise<void> | null = null;

/** 방의 운행 시간: 출발 ~ 예상 도착 (승하차 포함) */
export function rideWindow(room: { departAt: Date; distanceKm: number; regionId: string }) {
  return { start: room.departAt, end: estimateArrival(room.departAt, room.distanceKm, room.regionId).arriveAt };
}

/** 모든 기사님의 급한 콜 조건 정보 (이미 맡은 운행 시간 포함) */
export async function loadCallDrivers(tx: Prisma.TransactionClient = db): Promise<(CallDriver & { id: string })[]> {
  const drivers = await tx.user.findMany({
    where: { role: "DRIVER" },
    include: { drivenRooms: { where: { completedAt: null, departAt: { gte: new Date(Date.now() - 6 * 60 * 60000) } } } },
  });
  return drivers.map((d) => ({
    id: d.id,
    seatCount: d.seatCount,
    serviceCity: d.serviceCity,
    serviceDistrict: d.serviceDistrict,
    busy: d.drivenRooms.map(rideWindow),
  }));
}

type CallRoomRow = { departAt: Date; distanceKm: number; regionId: string; originLat: number; originLng: number; members: { teamSize: number }[] };

export function canDriverTake(driver: CallDriver, room: CallRoomRow) {
  return canTakeCall(driver, {
    area: resolveArea(room.originLat, room.originLng),
    occupied: occupiedOf(room),
    window: rideWindow(room),
  });
}

async function run() {
  const now = new Date();
  const due = await db.room.findMany({
    where: {
      driverId: null,
      completedAt: null,
      noDriverAt: null,
      departAt: { gt: now, lte: new Date(now.getTime() + URGENT_CALL_MIN * 60000) },
    },
    include: { members: true },
  });
  if (due.length === 0) return;
  const drivers = await loadCallDrivers();

  for (const room of due) {
    if (room.members.length === 0) continue;
    const step = nextCallStep({ ...room, hasDriver: false, completed: false }, now);
    if (step === "OPEN_URGENT") {
      const eligible = drivers.filter((d) => canDriverTake(d, room)).length;
      await db.$transaction(async (tx) => {
        // 동시에 여러 요청이 와도 한 번만 처리
        const { count } = await tx.room.updateMany({
          where: { id: room.id, urgentCallAt: null, driverId: null },
          data: { urgentCallAt: now, ...(eligible === 0 ? { noDriverAt: now } : {}) },
        });
        if (count === 0) return;
        await systemMessage(
          room.id,
          eligible > 0
            ? `🚨 출발 ${URGENT_CALL_MIN}분 전까지 기사님이 없어 조건에 맞는 기사님 ${eligible}분께 급한 콜을 보냈어요. 먼저 수락한 기사님이 배정돼요.`
            : "😢 지금 배정 가능한 기사님이 없어요. 출발 시간을 바꾸거나 방을 취소할 수 있어요 (⋯ 메뉴 또는 위 안내).",
          tx,
        );
      });
    } else if (step === "NOTIFY_NO_DRIVER") {
      await db.$transaction(async (tx) => {
        const { count } = await tx.room.updateMany({ where: { id: room.id, noDriverAt: null, driverId: null }, data: { noDriverAt: now } });
        if (count === 0) return;
        await systemMessage(
          room.id,
          "😢 급한 콜을 받은 기사님이 아직 없어요. 출발 시간을 바꾸거나 방을 취소할 수 있어요. 그사이 기사님이 수락하면 바로 배정돼요.",
          tx,
        );
      });
    }
  }
}

/** 급한 콜·기사님 없음 안내가 필요한 방을 처리한다 (3초에 한 번까지) */
export async function syncDriverCalls(): Promise<void> {
  if (running) return running;
  if (Date.now() - lastRun < MIN_INTERVAL_MS) return;
  lastRun = Date.now();
  running = run()
    .catch((e) => console.error("[driverCall]", e))
    .finally(() => {
      running = null;
    });
  return running;
}

// 데모용 시드 데이터. 실행: npm run db:reset
// 방 출발 시간은 "지금"을 기준으로 만들어지므로, 시연 직전에 db:reset 하는 것을 권장.
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { estimateRoadKm } from "../src/lib/fare";
import { getRegion, SERVICE_CONFIG } from "../src/lib/regions";

const db = new PrismaClient();
const PASSWORD = "moa1234";

type UserSeed = {
  key: string;
  email: string;
  name: string;
  role?: "PASSENGER" | "DRIVER";
  rides: number;   // 탑승(운행) 횟수
  onTime: number;  // 약속 시간에 맞춘 횟수
  demoKey?: string;
  carModel?: string;
  carNumber?: string;
  serviceCity?: string; // 기사님 운행 도시 (src/lib/driverAreas.ts). 없으면 전체 지역
};

const USERS: UserSeed[] = [
  { key: "A", demoKey: "1-passenger-a", email: "a@moa.taxi", name: "김민지", rides: 51, onTime: 50 },
  { key: "B", demoKey: "2-passenger-b", email: "b@moa.taxi", name: "이준호", rides: 34, onTime: 31 },
  { key: "C", demoKey: "3-passenger-c", email: "c@moa.taxi", name: "박서연", rides: 0, onTime: 0 },
  { key: "D1", demoKey: "4-driver", email: "driver@moa.taxi", name: "최동수 기사님", role: "DRIVER", rides: 412, onTime: 409, carModel: "스타리아 11인승 (벤티)", carNumber: "제주 12바 3456" },
  { key: "P1", email: "haneul@moa.taxi", name: "정하늘", rides: 24, onTime: 23 },
  { key: "P2", email: "sehun@moa.taxi", name: "오세훈", rides: 8, onTime: 6 },
  { key: "P3", email: "jiwoo@moa.taxi", name: "한지우", rides: 30, onTime: 30 },
  { key: "P4", email: "taeyun@moa.taxi", name: "강태윤", rides: 3, onTime: 3 },
  { key: "D2", email: "busan.driver@moa.taxi", name: "윤성호 기사님", role: "DRIVER", rides: 287, onTime: 280, carModel: "카니발 하이리무진", carNumber: "부산 34사 7788", serviceCity: "busan" },
  { key: "D3", email: "osaka.driver@moa.taxi", name: "사토 켄지 기사님", role: "DRIVER", rides: 154, onTime: 150, carModel: "토요타 하이에이스", carNumber: "なにわ 500 あ 12-34", serviceCity: "osaka" },
  { key: "D4", email: "danang.driver@moa.taxi", name: "응우옌 반 안 기사님", role: "DRIVER", rides: 96, onTime: 92, carModel: "포드 트랜짓 16인승", carNumber: "43A-123.45", serviceCity: "danang" },
];

type Point = { name: string; lat: number; lng: number };
type MemberSeed = {
  user: string;
  size: number;
  confirmed?: boolean;
  m?: number;                              // 남성 인원
  f?: number;                              // 여성 인원 (m+f 는 size 와 같아야 함)
  pref?: "ANY" | "MALE_ONLY" | "FEMALE_ONLY"; // 선호 합승
  big?: number;                            // 큰 캐리어
  small?: number;                          // 작은 캐리어·배낭
  from?: Point;                            // 방 출발지와 다른 승차 지점 (경유지)
  to?: Point;                              // 방 도착지와 다른 하차 지점 (경유지)
};

type RoomSeed = {
  region: string;
  from: string;
  to: string;
  inMinutes: number;
  host: string;
  members: MemberSeed[]; // 첫 번째가 방장
  driver?: string;
  description?: string; // 방 소개 (2번 방 목록·4번 기사님 화면에 표시)
  chat?: [string, string][]; // [사용자 key, 메시지]
};

const ROOMS: RoomSeed[] = [
  {
    region: "jeju", from: "제주국제공항", to: "중문관광단지", description: "친구랑 둘이 중문 호텔 가요. 큰 캐리어 2개 있어요!", inMinutes: 180, host: "A", driver: "D1",
    members: [
      { user: "A", size: 2, f: 2, big: 2 },
      { user: "B", size: 1, m: 1, small: 1, to: { name: "색달해수욕장", lat: 33.2436, lng: 126.4096 } },
    ],
    chat: [
      ["A", "안녕하세요! 저희는 친구랑 둘이에요 😊"],
      ["B", "반갑습니다~ 저는 혼자 여행 중이에요"],
      ["D1", "안녕하세요, 오늘 운행 맡은 기사입니다. 공항 5번 게이트 앞 택시 승강장에서 뵙겠습니다."],
    ],
  },
  {
    region: "jeju", from: "제주국제공항", to: "성산일출봉", inMinutes: 120, host: "P1", driver: "D1",
    members: [
      { user: "P1", size: 2, m: 1, f: 1, big: 1, small: 1 },
      { user: "P2", size: 1, confirmed: true, m: 1, big: 1, from: { name: "제주시청", lat: 33.4996, lng: 126.5312 }, to: { name: "섭지코지", lat: 33.424, lng: 126.931 } },
    ],
    chat: [["P1", "성산 가시는 분 환영합니다! 짐 많으신 분은 미리 말씀해 주세요"], ["P2", "저는 캐리어 하나예요"]],
  },
  {
    // 출발 10~20분 전인데 기사님이 없는 방 → db:reset 직후 채팅방이나 기사님 화면을 열면 🚨 급한 콜이 뜨고,
    // 출발 10분 전까지 아무도 수락하지 않으면 "배정 가능한 기사님이 없어요" 안내 + 시간 변경·방 취소 버튼
    region: "jeju", from: "동문재래시장", to: "함덕해수욕장", inMinutes: 10, host: "C",
    members: [
      { user: "C", size: 1, f: 1, small: 1 },
      { user: "P2", size: 1, m: 1, big: 1 },
    ],
    chat: [["C", "곧 출발인데 기사님이 아직 안 잡혔네요 😥"]],
  },
  {
    region: "jeju", from: "동문재래시장", to: "협재해수욕장", description: "협재에서 노을 보러 가요 🌅 조용히 가실 분 환영해요.", inMinutes: 300, host: "P3",
    members: [{ user: "P3", size: 3, f: 3, pref: "FEMALE_ONLY", small: 3 }],
    chat: [["P3", "협재에서 노을 보실 분~ 여자 셋이서 출발해요. 여성분만 함께해요!"]],
  },
  {
    region: "busan", from: "김해국제공항", to: "해운대해수욕장", inMinutes: 90, host: "P4", driver: "D2",
    members: [
      { user: "P4", size: 2, confirmed: true, m: 2, big: 2 },
      { user: "C", size: 2, f: 2, big: 1, small: 1 },
    ],
    chat: [["P4", "해운대 숙소로 바로 가요!"], ["C", "저희도 해운대 근처예요. 국내선 도착장에서 봬요"]],
  },
  {
    region: "gangneung", from: "강릉역", to: "안목해변 커피거리", description: "카페거리 가는 분 같이 가요~", inMinutes: 240, host: "P3",
    members: [{ user: "P3", size: 1, f: 1, small: 1 }],
  },
  {
    region: "gyeongju", from: "신경주역", to: "불국사", inMinutes: 60 * 24, host: "B",
    members: [{ user: "B", size: 1, m: 1, pref: "MALE_ONLY", small: 1 }],
  },
  {
    region: "osaka", from: "간사이국제공항", to: "도톤보리", inMinutes: 360, host: "C", driver: "D3",
    members: [
      { user: "C", size: 2, f: 2, big: 2 },
      { user: "P1", size: 1, f: 1, big: 1 },
    ],
    chat: [["C", "오사카 첫 여행이에요! 도톤보리 쪽 호텔 가요"], ["D3", "こんにちは! 한국어 조금 해요. 1층 도착 로비에서 기다릴게요."]],
  },
  {
    region: "danang", from: "다낭국제공항", to: "호이안 올드타운", inMinutes: 60 * 26, host: "P4", driver: "D4",
    members: [{ user: "P4", size: 4, m: 2, f: 2, big: 4 }],
  },
  {
    region: "bangkok", from: "수완나품공항", to: "카오산로드", description: "Late arrival, sharing to Khao San. 한국어 가능해요.", inMinutes: 480, host: "P2",
    members: [{ user: "P2", size: 1, m: 1, small: 1 }],
  },
];

function roundToTen(date: Date) {
  const ms = 10 * 60 * 1000;
  return new Date(Math.ceil(date.getTime() / ms) * ms);
}

async function main() {
  await db.message.deleteMany();
  await db.image.deleteMany();
  await db.roomMember.deleteMany();
  await db.room.deleteMany();
  await db.session.deleteMany();
  await db.user.deleteMany();

  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  const ids: Record<string, string> = {};
  const names: Record<string, string> = {};
  for (const u of USERS) {
    const created = await db.user.create({
      data: {
        email: u.email,
        name: u.name,
        role: u.role ?? "PASSENGER",
        rideCount: u.rides,
        onTimeCount: u.onTime,
        demoKey: u.demoKey,
        carModel: u.carModel,
        carNumber: u.carNumber,
        serviceCity: u.serviceCity,
        passwordHash,
      },
    });
    ids[u.key] = created.id;
    names[u.key] = u.name;
  }

  for (const r of ROOMS) {
    const region = getRegion(r.region)!;
    const from = region.places.find((p) => p.name === r.from)!;
    const to = region.places.find((p) => p.name === r.to)!;
    const room = await db.room.create({
      data: {
        regionId: region.id,
        originName: from.name,
        originLat: from.lat,
        originLng: from.lng,
        destName: to.name,
        destLat: to.lat,
        destLng: to.lng,
        distanceKm: estimateRoadKm(from.lat, from.lng, to.lat, to.lng),
        departAt: roundToTen(new Date(Date.now() + r.inMinutes * 60 * 1000)),
        capacity: SERVICE_CONFIG.vehicleCapacity,
        hostId: ids[r.host],
        driverId: r.driver ? ids[r.driver] : null,
        description: r.description ?? null,
      },
    });

    const host = r.members[0];
    await db.message.create({
      data: { roomId: room.id, type: "SYSTEM", text: `${names[host.user]}님(${host.size}명)이 방을 만들었어요. 탑승 장소와 시간을 채팅으로 정해 보세요!` },
    });
    for (const m of r.members) {
      await db.roomMember.create({
        data: {
          roomId: room.id,
          userId: ids[m.user],
          teamSize: m.size,
          confirmed: !!m.confirmed,
          maleCount: m.m ?? 0,
          femaleCount: m.f ?? 0,
          genderPref: m.pref ?? "ANY",
          luggageLarge: m.big ?? 0,
          luggageSmall: m.small ?? 0,
          originName: m.from?.name,
          originLat: m.from?.lat,
          originLng: m.from?.lng,
          destName: m.to?.name,
          destLat: m.to?.lat,
          destLng: m.to?.lng,
        },
      });
      if (m !== host) {
        await db.message.create({
          data: { roomId: room.id, type: "SYSTEM", text: `${names[m.user]}님(${m.size}명)이 참여했어요. 팀당 금액이 다시 계산되었어요.` },
        });
      }
    }
    if (r.driver) {
      await db.message.create({
        data: { roomId: room.id, type: "SYSTEM", text: `${names[r.driver]}이 배정되었어요 🚐` },
      });
    }
    for (const [who, text] of r.chat ?? []) {
      await db.message.create({ data: { roomId: room.id, userId: ids[who], type: "TEXT", text } });
    }
    for (const m of r.members.filter((x) => x.confirmed)) {
      await db.message.create({
        data: { roomId: room.id, type: "SYSTEM", text: `${names[m.user]}님이 참여를 확정했어요 ✅` },
      });
    }
  }

  console.log(`✅ 시드 완료: 사용자 ${USERS.length}명, 방 ${ROOMS.length}개 (모든 계정 비밀번호: ${PASSWORD})`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());

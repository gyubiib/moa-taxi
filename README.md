# 🚐 MOA TAXI — 관광지 택시 합승 매칭

같은 시간, 같은 방향으로 이동하는 한국인 여행자를 벤티(대형 택시) 한 대에 함께 태워 주는 합승 매칭 서비스입니다.
출발지·도착지는 지도에서 누르거나 이름으로 검색해 고르고, 지역(요금·통화)은 위치로 자동 판단합니다.
국내는 어디든 이용할 수 있고(제주·부산·강릉·경주는 지역별 요금, 그 밖은 국내 기본 요금), 해외는 오사카·다낭·방콕을 지원합니다.

## 실행 방법

필요한 것: Node.js 22.12 이상, 인터넷 연결(지도·장소 검색) — 외부 API 키나 유료 서비스는 없습니다.

```bash
npm install
npm run dev
```

브라우저에서 http://localhost:3000 을 엽니다. 처음 실행할 때 DB(`prisma/dev.db`)와 데모 데이터가 자동으로 만들어집니다.

| 명령 | 설명 |
| --- | --- |
| `npm run dev` | 개발 서버 실행 (DB가 없으면 자동 생성, 스키마가 바뀌었으면 자동 반영) |
| `npm run db:reset` | DB를 새로 만들고 데모 데이터를 넣음. 데모 방의 출발 시간이 "지금" 기준으로 다시 만들어지므로 **시연 직전에 실행 권장**. 개발 서버를 끈 상태에서 실행하세요 |
| `npm test` | 요금 계산·매칭·금지어·약속 지킴률 단위 테스트 |
| `npm run build && npm start` | 프로덕션 빌드 후 실행 |

### 시연 팁

- 로그인 화면의 **데모 계정 버튼**(승객 A·B·C, 기사님)으로 바로 로그인할 수 있습니다. 모든 데모 계정의 비밀번호는 `moa1234`입니다.
- **실시간 채팅 시연**: 일반 창과 시크릿 창(또는 다른 브라우저)에서 각각 승객 A, 승객 B로 로그인한 뒤 같은 방에 들어가세요. 시드 데이터의 "제주국제공항 → 중문관광단지" 방에는 A와 B가 이미 함께 들어가 있습니다.
- **휴대폰으로 시연**: PC와 같은 와이파이에서 `http://<PC의 IP>:3000`으로 접속합니다. 단, 휴대폰 브라우저는 https가 아닌 주소에서 GPS를 막기 때문에 위치공유는 **지도에서 위치를 직접 찍는 방식**으로 동작합니다(PC의 localhost에서는 GPS도 동작).

## 파트 구성

| 파트 | 화면 | 경로 | 담당 |
| --- | --- | --- | --- |
| 1 | 메인: 출발지·도착지·출발 시간·인원 입력, 지도, 예상 요금, 동승 찾기 | `/` → `src/app/page.tsx` | 이 저장소 |
| 2 | 방 목록 | `/rooms` → `src/app/rooms/page.tsx` | 팀원 (지금은 🚧 **임시 화면**) |
| 3 | 방 채팅: 방 정보·모집 현황·요금, 실시간 채팅, 참여 확정·위치공유·사진 | `/rooms/[id]` → `src/app/rooms/[id]/page.tsx` | 이 저장소 |
| 4 | 기사님 페이지 | 미구현 (예: `/driver`) | 팀원 |

로그인(`/login`)과 공용 DB·API는 모든 파트가 함께 씁니다.

## 팀원 연동 가이드

### 2번 파트(방 목록)를 붙일 때

`src/app/rooms/page.tsx`(임시 화면)를 자기 화면으로 바꾸면 됩니다.

**1번 → 2번으로 넘어오는 쿼리** (`/rooms?...`)

| 이름 | 예시 | 설명 |
| --- | --- | --- |
| `region` | `jeju` | 위치로 자동 판단한 지역 id (`src/lib/regions.ts`, 국내 기타 지역은 `korea`) |
| `oName`, `oLat`, `oLng` | `제주국제공항`, `33.507`, `126.4927` | 출발지 |
| `dName`, `dLat`, `dLng` | `성산일출봉`, ... | 도착지 |
| `time` | `2026-12-01T05:00:00.000Z` | 출발 시각 (ISO) |
| `size` | `2` | 우리 팀 인원 |

**사용할 API**
- `GET /api/rooms?region=&oLat=&oLng=&dLat=&dLng=&time=&size=` → `{ rooms: (RoomSummaryDto & { matched })[] }`. 조건이 맞는 방(`matched: true`)이 먼저 옵니다. 매칭 기준은 출발 ±30분, 출발지·도착지 각 3km 이내, 남은 자리 충분입니다(`src/lib/match.ts`).
- `POST /api/rooms` (body: `originName, originLat, originLng, destName, destLat, destLng, departAt, teamSize`) → `{ id }`. 만든 사람이 방장으로 참여합니다. 지역은 서버가 좌표로 다시 판단합니다.
- 방장·참여자 신뢰 지표는 `hostTrust` / `trust` (`{ rideCount, onTimeCount }`)이고, 화면에는 `<TrustBadge trust={...} />`(`src/components/ui.tsx`)로 보여 주면 됩니다.
- 방에 들어갈 때는 `/rooms/{id}?size={팀 인원}`으로 이동하면 3번 화면이 참여 전 요금 미리보기와 참여 버튼을 보여 줍니다.

### 4번 파트(기사님)를 붙일 때

- 기사님 계정은 `User.role = "DRIVER"`이고, 차량 정보는 `carModel`, `carNumber`에 있습니다.
- 방을 수락하면 `Room.driverId`에 기사님 id를 넣으면 됩니다. 넣는 순간부터 3번 화면에 기사님 정보가 보이고, 기사님도 그 방 채팅에 참여할 수 있습니다.
- 시스템 메시지는 `src/lib/rooms.ts`의 `systemMessage(roomId, "최동수 기사님이 배정되었어요 🚐")`로 남길 수 있습니다.
- 내 배정 방 목록: `GET /api/rooms/mine`
- 기사님 수입: `calculateFare()`(`src/lib/fare.ts`)의 `driverRevenue`(원래 요금 × 1.3), `platformFee`(10%), `driverNet`.
- **운행 완료 시 약속 지킴률 기록**: 각 승객(과 기사님)에 대해 `recordRide(userId, onTime)`(`src/lib/rooms.ts`)를 호출하세요. 제시간에 탔으면 `onTime = true`, 지각·노쇼면 `false`입니다.

### 전체 API

모든 API는 로그인 쿠키가 필요하고, 실패하면 `{ error: "한국어 메시지" }`를 돌려줍니다.

| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| POST | `/api/auth/signup` | 회원가입 `{ email, password, name }` |
| POST | `/api/auth/login` | 로그인 `{ email, password }` |
| GET/POST | `/api/auth/demo` | 데모 계정 목록 / 데모 로그인 `{ key }` |
| POST | `/api/auth/logout` | 로그아웃 |
| GET | `/api/auth/me` | 내 정보 |
| GET/POST | `/api/rooms` | 방 목록 / 방 만들기 |
| GET | `/api/rooms/mine` | 내가 참여 중인 방(기사님은 배정된 방) |
| GET | `/api/rooms/{id}?size=N` | 방 상세 + 보는 사람 기준 요금 |
| POST | `/api/rooms/{id}/join` | 참여 `{ teamSize }` |
| POST | `/api/rooms/{id}/leave` | 나가기 (확정 전, 모집 중일 때만 가능) |
| POST | `/api/rooms/{id}/confirm` | 참여 확정 / 취소 `{ confirmed }` |
| POST | `/api/rooms/{id}/close` | 방장 모집 마감 (전원 확정 필요) |
| GET | `/api/rooms/{id}/messages?after=마지막id` | 새 메시지 |
| POST | `/api/rooms/{id}/messages` | `{ type: "TEXT", text }` 또는 `{ type: "LOCATION", lat, lng, text }` |
| POST | `/api/rooms/{id}/photos` | 사진 (multipart, 필드명 `photo`) |
| GET | `/api/images/{id}` | 사진 파일 |
| GET | `/api/geocode?q=검색어` | 장소 검색 → `{ places: [{ name, address, lat, lng }] }` |
| GET | `/api/geocode/reverse?lat=&lng=` | 좌표 → 장소 이름 `{ place }` |

## 핵심 규칙

### 요금 (`src/lib/fare.ts`, 테스트: `src/lib/fare.test.ts`)

```
원래 요금(단독 운행) = 기본요금 + max(0, 거리 − 기본거리) × km당 요금
기사님 운행 수입     = 원래 요금 × 1.3            (30% 프로모션, 고정)
1인당 금액           = 기사님 수입 ÷ 차량 전체 인원 → 올림 (원화 100원 단위)
우리 팀 부담액       = 1인당 금액 × 우리 팀 인원
절약액(팀 기준)      = 원래 요금 − 우리 팀 부담액
플랫폼 수수료        = 기사님 수입 × 10%
```

- 거리는 직선거리 × 1.3(도로 보정)으로 추정합니다.
- 지역별 기본요금·km당 요금·올림 단위·고정 환율은 `src/lib/regions.ts`에 있습니다(데모용 설정값). 해외는 현지 통화로 계산하고 원화 환산액을 함께 보여 줍니다.
- 인원이 바뀌면 1.5초 안에 모든 참여자 화면에서 금액이 다시 계산되고 알림이 뜹니다.

### 지역 판단 (`src/lib/regions.ts`의 `resolveTripRegion`)

- 출발지가 제주·부산·강릉·경주·오사카·다낭·방콕 반경 안이면 그 지역 요금, 그 밖의 국내는 "국내" 기본 요금으로 계산합니다(요금·통화는 출발지 기준).
- 막는 경우: 서비스하지 않는 해외, 해외에서 다른 도시로 이동, 제주↔육지, 직선 150km 초과.
- 장소 검색은 OpenStreetMap Nominatim을 서버를 거쳐 사용합니다(API 키 없음). 이용 규칙에 따라 초당 1회로 제한하고 결과를 캐시하며, 글자를 칠 때마다 자동완성하지 않고 Enter/🔍를 눌렀을 때만 검색합니다. 해외 장소는 영어로 검색하면 더 잘 찾아집니다.

### 신뢰 지표: 약속 지킴률 (`src/lib/trust.ts`)

- 합승의 가장 큰 위험인 노쇼·지각을 기준으로, **약속 시간에 맞춰 탑승한 비율**(`onTimeCount ÷ rideCount`, 내림)과 탑승 횟수를 보여 줍니다. 예: `⏰ 약속 98% · 탑승 51회`
- 탑승 기록이 없으면 `🌱 첫 탑승`으로 표시합니다.

### 채팅 금지어 (`src/lib/moderation.ts`, 테스트: `moderation.test.ts`)

- **욕설·비속어**와 **이성 만남·데이트 목적 표현**(예: "저희 2대2 데이트할까요?", "술 한잔 하실 분", "번호 따도 되나요")은 보낼 수 없습니다.
- 화면에서 보내기 전에 바로 안내하고(입력한 글은 남김), 서버에서도 한 번 더 막습니다. 위치공유 문구와 회원가입 닉네임에도 적용됩니다.
- "시.발", "ㅅ ㅂ", "씨1발"처럼 기호·공백·숫자를 끼운 우회 표현도 잡고, "시발점", "시바견", "휴대폰이 꺼져 있어요"처럼 정상적인 말은 통과시킵니다. 단어 목록은 파일 위쪽 배열에서 고칠 수 있습니다.

### 방 상태

- **모집 중** → 참여·나가기 가능. 각 팀이 "참여 확정"을 누릅니다.
- **모집 완료**: ① 7자리가 모두 차고 전원이 확정하면 자동으로, 또는 ② 전원이 확정한 상태에서 방장이 "모집 마감"을 누르면 바뀝니다. 이후에는 참여·나가기가 막히고 인원과 요금이 확정됩니다.
- 참여 확정한 팀은 확정을 취소해야 나갈 수 있습니다. 방장이 나가면 다음 참여자가 방장이 되고, 마지막 사람이 나가면 방이 삭제됩니다.

### 채팅

- 1.5초마다 새 메시지만(`after=마지막 id`) 가져오는 방식으로 실시간처럼 동작합니다.
- 위치공유는 GPS로 현재 위치를 잡거나 지도에서 직접 찍어서 지도 카드로 보냅니다.
- 사진은 브라우저에서 최대 1280px로 줄인 뒤 DB에 저장합니다.

## 기술 스택

- Next.js 16 (App Router) + TypeScript + Tailwind CSS 4
- Prisma 6 + SQLite (파일 하나짜리 DB, 설치 필요 없음)
- Leaflet + OpenStreetMap (API 키 필요 없음)
- Vitest (단위 테스트)

## 폴더 구조

```
prisma/
  schema.prisma      공용 데이터 모델 (User, Session, Room, RoomMember, Message, Image)
  seed.ts            데모 데이터
scripts/
  setup-db.mjs       npm run dev 전에 DB 자동 준비
  reset-db.mjs       npm run db:reset
src/
  app/
    page.tsx         1번 메인
    login/           로그인 · 회원가입 · 데모 계정
    rooms/page.tsx   2번 방 목록 (임시)
    rooms/[id]/      3번 방 채팅
    api/             API
  components/
    MapView.tsx      지도 (Leaflet)
    PlaceSearchField.tsx  출발지·도착지 검색 입력 칸
    room/            3번 화면 부품 (방 정보, 요금, 메시지, 위치공유, 실시간 동기화)
  lib/
    fare.ts          요금 계산 (+ 테스트)
    match.ts         방 조건 매칭 (+ 테스트)
    regions.ts       지역 판단·요금 설정값
    moderation.ts    채팅 금지어 (+ 테스트)
    trust.ts         약속 지킴률
    geocode.ts       장소 검색 (서버, OpenStreetMap Nominatim)
    rooms.ts         방 데이터 가공 (서버)
    auth.ts          세션 로그인 (서버)
```

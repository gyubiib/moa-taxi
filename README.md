# 🚐 MOA TAXI — 관광지 택시 합승 매칭

같은 시간, 같은 방향으로 이동하는 한국인 여행자를 벤티(대형 택시) 한 대에 함께 태워 주는 합승 매칭 서비스입니다.
출발지·도착지는 지도에서 누르거나 이름으로 검색해 고르고, 지역(요금·통화)은 위치로 자동 판단합니다.
국내는 어디든 이용할 수 있고(제주·부산·강릉·경주는 지역별 요금, 그 밖은 국내 기본 요금), 해외는 오사카·다낭·방콕을 지원합니다.

## ▶ 바로 시연하기

### 👉 **https://moa-taxi.onrender.com**

설치 없이 위 링크로 접속하면 바로 써 볼 수 있습니다(PC·휴대폰 모두 가능).

- 로그인 화면의 **데모 계정 버튼**(승객 A·B·C, 기사님)을 누르면 바로 로그인됩니다. 비밀번호는 모두 `moa1234`입니다.
- 실시간 채팅은 일반 창과 시크릿 창에서 각각 승객 A, 승객 B로 로그인한 뒤 같은 방에 들어가 보세요.
- 기사님 화면은 **기사님** 데모 계정으로 로그인하면 볼 수 있습니다.
- 무료 서버라 한동안 접속이 없으면 잠들어요. **첫 접속은 30~60초쯤 걸릴 수 있으니** 잠시 기다려 주세요.
- 서버가 다시 켜질 때마다 데모 데이터가 처음 상태로 돌아갑니다(시연 중 만든 방·채팅도 사라짐).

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
| `npm test` | 요금 계산·매칭·금지어·약속 지킴률·예상 도착 시간·방 목록 필터·기사님 규칙·운행 지역 단위 테스트 |
| `npm run build && npm start` | 프로덕션 빌드 후 실행 |

### 시연 팁

- 로그인 화면의 **데모 계정 버튼**(승객 A·B·C, 기사님)으로 바로 로그인할 수 있습니다. 모든 데모 계정의 비밀번호는 `moa1234`입니다.
- **실시간 채팅 시연**: 일반 창과 시크릿 창(또는 다른 브라우저)에서 각각 승객 A, 승객 B로 로그인한 뒤 같은 방에 들어가세요. 시드 데이터의 "제주국제공항 → 중문관광단지" 방에는 A와 B가 이미 함께 들어가 있습니다.
- **방 목록(2번) 시연**: 메인에서 출발지·도착지를 정하고 "동승 찾기"를 누르면 방 목록이 나옵니다. 전체 / 가까운 / 맞춤 탭을 바꿔 보고, 오른쪽 아래 **+ 등록하기**로 새 방을 만들 수 있습니다.
- **기사님(4번) 시연**: 시크릿 창에서 **기사님** 데모 계정으로 로그인하면 기사님 페이지(`/driver`)로 바로 이동합니다. ⚙️ 차 설정에서 인승과 운행 지역을 정한 뒤 "새 콜"에서 방에 참여해 보세요.
- **운행 완료 시연**: 출발 시간이 지나야 운행 완료를 할 수 있으므로, 2번 화면에서 몇 분 뒤 출발하는 방을 만들고 기사님이 참여·참여 확정한 뒤 출발 시간이 지나면 눌러 보세요.
- **기사님 회원가입**: 회원가입 탭에서 "🚐 기사님으로 가입할게요"를 체크합니다. 데모 가입 코드는 `MOA-DRIVER`입니다(환경변수 `DRIVER_SIGNUP_CODE`로 바꿀 수 있음). 예: 자격증 번호 `11-23-012345`, 차량번호 `서울 12바 3456`.
- **휴대폰으로 시연**: PC와 같은 와이파이에서 `http://<PC의 IP>:3000`으로 접속합니다. 단, 휴대폰 브라우저는 https가 아닌 주소에서 GPS를 막기 때문에 위치공유는 **지도에서 위치를 직접 찍는 방식**으로 동작합니다(PC의 localhost에서는 GPS도 동작).

## 파트 구성

| 파트 | 화면 | 경로 | 담당 |
| --- | --- | --- | --- |
| 1 | 메인: 출발지·도착지·출발 시간·인원 입력, 지도, 예상 요금, 동승 찾기 | `/` → `src/app/page.tsx` | 이 저장소 |
| 2 | 방 목록: 전체·가까운·맞춤 탭, 예상 도착 시간·요금, 참여·채팅, + 등록하기 | `/rooms` → `src/app/rooms/page.tsx` | 팀원 |
| 3 | 방 채팅: 방 정보·모집 현황·요금, 실시간 채팅, 참여 확정·위치공유·사진 | `/rooms/[id]` → `src/app/rooms/[id]/page.tsx` | 이 저장소 |
| 4 | 기사님 페이지: 차 설정(인승·운행 지역), 지역별 방 목록·예상 수입, 참여·확정·배정 취소·운행 완료 | `/driver` → `src/app/driver/page.tsx` | 팀원 |

로그인(`/login`)과 공용 DB·API는 모든 파트가 함께 씁니다.

## 팀원 연동 가이드

### 2번 파트(방 목록)

`src/app/rooms/page.tsx` (부품: `src/components/roomList/`, 규칙: `src/lib/roomList.ts`, `src/lib/eta.ts`)

**1번 → 2번으로 넘어오는 쿼리** (`/rooms?...`)

| 이름 | 예시 | 설명 |
| --- | --- | --- |
| `region` | `jeju` | 위치로 자동 판단한 지역 id (`src/lib/regions.ts`, 국내 기타 지역은 `korea`) |
| `oName`, `oLat`, `oLng` | `제주국제공항`, `33.507`, `126.4927` | 출발지 |
| `dName`, `dLat`, `dLng` | `성산일출봉`, ... | 도착지 |
| `time` | `2026-12-01T05:00:00.000Z` | 출발 시각 (ISO) |
| `size` | `2` | 우리 팀 인원 (남·여 인원이 없을 때만 사용) |

**우리 팀 정보**: 1번 메인이 브라우저에 저장한 값(`loadTripForm()`, `src/lib/tripProfile.ts`)에서 남·여 인원·선호 합승·짐을 불러오고, 2번 화면의 **수정** 버튼(1번 `TeamFields` 재사용)으로 고칠 수 있습니다.

**화면**
- 탭: **전체**(지역의 방 전체) / **가까운**(내 출발지·도착지와 방 출발지·도착지 사이 거리를 각각 1·3·5·10·20km 중에서 선택, 가까운 순) / **맞춤**(우리 팀 자리 여부, 모집 중, 현재 인원 제한, 출발지·도착지 키워드, 출발 시간대, 팀 부담액 상한, 방장 약속 지킴률 90% 이상).
- **합승 조건 필터**: 전체 / 남녀 같이 / 남자만 / 여자만 (모든 탭에 함께 적용, `matchesRule()`).
- 방 카드: 출발 시각, 출발지/도착지, **방 소개**, **성별 조건 배지**, **짐 합계**, 경유지 수, 예상 도착 시간, 인원, 모집 상태, 팀당·인당 요금, **경로 보기**(승하차 지점 번호·도로 경로, `src/components/StopsMap.tsx`), **참여**·**채팅** 버튼.
- 우리 팀이 방의 성별 조건에 맞지 않으면(`checkCompanion`) 참여 버튼이 "참여 불가"로 잠기고 이유가 표시됩니다.
- **참여**는 `POST /api/rooms/{id}/join`으로 팀 정보(`teamSize, maleCount, femaleCount, genderPref, luggageLarge, luggageSmall`)와 내 출발지·도착지(`myOrigin`, `myDest`)를 함께 보냅니다. 방 지점과 다르면 경유지로 경로에 들어갑니다. **채팅**은 참여한 방만 3번 화면(`/rooms/{id}`)으로 들어가고, 참여하지 않았으면 "먼저 참여해 주세요"라고 안내합니다.
- 오른쪽 아래 **+ 등록하기**: 출발지·도착지·출발 시간·우리 팀(남·여 인원·선호 합승·짐)·**방 소개**(선택, 200자, 채팅 금지어 검사)로 `POST /api/rooms`를 호출해 방을 만듭니다.
- 목록은 15초마다 새로 불러옵니다.

**사용하는 API**
- `GET /api/rooms/browse?region=&size=&male=&female=&pref=` (2번 전용) → `{ rooms: BrowseRoomDto[] }`. 방마다 좌표·거리·보는 사람 기준 요금·내 참여 여부·성별 조건(`genderRule`)·짐(`luggage`)·방 소개(`description`)·승하차 순서(`stops`)·참여 불가 이유(`joinBlock`)를 함께 줍니다.
- `POST /api/rooms`, `POST /api/rooms/{id}/join` (공용)
- 기존 `GET /api/rooms`(조건 매칭, `src/lib/match.ts`)도 그대로 쓸 수 있습니다.

### 4번 파트(기사님)

`src/app/driver/page.tsx` (부품: `src/components/driver/`, 규칙: `src/lib/driver.ts`, 운행 지역: `src/lib/driverAreas.ts`, 서버: `src/lib/driverServer.ts`)

- 기사님 계정은 `User.role = "DRIVER"`이고, 기사님 로그인·가입 후에는 `/driver`로 이동합니다(따로 가려는 주소가 없을 때).
- **차 설정**: 차종(`carModel`), 차량번호(`carNumber`), 인승(`seatCount`, 운전석 포함), 운행 도시(`serviceCity`)·구(`serviceDistrict`). 도시·구가 비어 있으면 "전체"입니다.
- **탭**: 새 콜(기사님이 없는 방, 운행 지역으로 필터) / 내 운행 / 완료(최근 7일).
- **방 카드**: 출발지·도착지(이름 + 도시·구), 방 소개, 성별 조건·짐 합계(큰 캐리어는 강조), **운행 경로 보기**(경유지 포함 승하차 순서·도로 경로), 시간대별 예상 시간, 예상 실수령·일반 운행 대비 수입·시간당 수입, 참여자별(팀 인원·남녀·짐·자기 승하차 지점) 약속 지킴률과 평균. 출발 20분 전 급한 콜은 맨 위에 빨간 띠로 표시됩니다(조원 구현).
- **운행 겹침 제한**: 내가 맡은 다른 운행(출발 ~ 예상 도착)과 시간이 겹치는 방은 "운행 시간이 겹쳐요"로 참여 버튼이 잠기고, 수락 API도 409로 거절합니다(`conflictWith()`, `src/lib/driverServer.ts`).
- **참여하기**: `Room.driverId`에 기사님 id를 넣고 시스템 메시지를 남깁니다. 이때부터 3번 화면에 기사님 정보가 보이고, 기사님도 채팅에 참여할 수 있습니다(메시지에 "기사님" 표시).
- **참여 확정**: `Room.driverConfirmed`. 4번 화면과 3번 채팅방(기사님 자리 버튼) 양쪽에서 누를 수 있습니다.
- **운행 완료**: `Room.completedAt`을 채우고 방을 모집 완료로 바꿉니다. 기사님 운행 횟수만 기록합니다.
- **승객 약속 지킴률 기록**은 아직 하지 않습니다(3번 파트에서 구현 예정). 운행이 끝난 방은 `completedAt`으로 알 수 있고, 각 승객에 대해 `recordRide(userId, onTime)`(`src/lib/rooms.ts`)를 호출하면 됩니다.
- 기사님 수입 계산: `calculateFare()`(`src/lib/fare.ts`)의 `driverRevenue`(승객 팀들의 총 결제액), `platformFee`(10%), `driverNet` → 화면용 정리는 `driverEarnings()`(`src/lib/driver.ts`).

### 전체 API

모든 API는 로그인 쿠키가 필요하고, 실패하면 `{ error: "한국어 메시지" }`를 돌려줍니다.

| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| POST | `/api/auth/signup` | 회원가입 `{ email, password, name }` |
| POST | `/api/auth/login` | 로그인 `{ email, password }` |
| GET/POST | `/api/auth/demo` | 데모 계정 목록 / 데모 로그인 `{ key }` |
| POST | `/api/auth/logout` | 로그아웃 |
| GET | `/api/auth/me` | 내 정보 |
| GET/POST | `/api/rooms` | 방 목록 / 방 만들기 (팀 정보 + `description` 방 소개 선택, 200자) |
| GET | `/api/rooms/browse?region=&size=&male=&female=&pref=` | 2번 방 목록용 (좌표·거리·보는 사람 기준 요금·참여 여부·성별 조건·짐·방 소개·경유지·참여 불가 이유 포함) |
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
| POST | `/api/driver/signup` | 기사님 회원가입 `{ email, password, name, licenseNo, carModel, carNumber, seatCount, signupCode }` |
| GET/PATCH | `/api/driver/settings` | 기사님 차 설정 조회 / 저장 `{ carModel, carNumber, seatCount, serviceCity, serviceDistrict }` |
| GET | `/api/driver/rooms` | 기사님용 방 목록 (기사님 없는 방 + 내가 맡은 방) |
| POST | `/api/driver/rooms/{id}/accept` | 기사님 참여(배정) |
| POST | `/api/driver/rooms/{id}/confirm` | 기사님 참여 확정 / 취소 `{ confirmed }` |
| POST | `/api/driver/rooms/{id}/cancel` | 배정 취소 (출발 10분 전부터 불가) |
| POST | `/api/driver/rooms/{id}/complete` | 운행 완료 (출발 시간 이후, 참여 확정 필요) |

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

### 예상 도착 시간 (`src/lib/eta.ts`, 테스트: `eta.test.ts`)

- 도로 거리를 출발 시각부터 5분 단위로 나눠, 그 시각의 시간대별 평균 속도로 계산하고 승하차 시간 5분을 더합니다(데모용 추정치).
- 출퇴근 혼잡(07~10시, 17~20시) 22km/h · 낮(10~17시) 32km/h · 밤(20~22시) 38km/h · 심야(22~07시) 50km/h. 시간대는 지역의 현지 시각 기준입니다.

### 기사님 규칙 (`src/lib/driver.ts`, 테스트: `driver.test.ts`)

- 차량 인승(운전석 포함) − 1 = 태울 수 있는 승객 수. 승객이 그보다 많은 방에는 참여할 수 없습니다.
- 기사님이 맡은 뒤 승객이 더 들어와 차 좌석을 넘으면 **배정이 자동으로 취소**되고 채팅방에 안내가 남습니다(참여 API에서 처리, 인승을 설정하지 않은 기사님은 제외).
- 배정 취소는 출발 10분 전까지만 할 수 있습니다.
- 내가 맡은 운행끼리 시간(출발 ~ 예상 도착)이 겹치면 새 방을 맡을 수 없습니다(급한 콜 수락도 같은 규칙, `canTakeCall`).
- 운행 완료는 참여 확정을 한 뒤, 출발 시간이 지나야 할 수 있습니다.
- 기사님 가입은 자격증 번호(숫자 8자리 이상)·차량번호(예: `서울 12바 3456`)·차종·인승 형식을 확인하고, 가입 코드가 맞아야 합니다(실제 자격 조회는 하지 않는 데모용).

### 운행 지역 (`src/lib/driverAreas.ts`, 테스트: `driverAreas.test.ts`)

- 나라 → 도시 → 구 목록: 대한민국(서울·부산·인천·대전·대구·광주·제주·강릉·경주·그 밖의 국내), 일본(오사카), 베트남(다낭), 태국(방콕).
- 방의 출발지가 어느 구인지는 구마다 둔 기준점 중 가장 가까운 곳으로 정하는 **근사 방식**이라 구 경계 근처에서는 틀릴 수 있습니다. 도시·구는 파일의 목록에 추가하면 됩니다.

## 기술 스택

- Next.js 16 (App Router) + TypeScript + Tailwind CSS 4
- Prisma 6 + SQLite (파일 하나짜리 DB, 설치 필요 없음)
- Leaflet + OpenStreetMap (API 키 필요 없음)
- Vitest (단위 테스트)

## 폴더 구조

```
prisma/
  schema.prisma      공용 데이터 모델 (User, Session, Room, RoomMember, Message, Image)
                     기사님 필드: User.seatCount·licenseNo·serviceCity·serviceDistrict, Room.driverConfirmed·completedAt
  seed.ts            데모 데이터
scripts/
  setup-db.mjs       npm run dev 전에 DB 자동 준비
  reset-db.mjs       npm run db:reset
src/
  app/
    page.tsx         1번 메인
    login/           로그인 · 회원가입 · 데모 계정
    rooms/page.tsx   2번 방 목록
    rooms/[id]/      3번 방 채팅
    driver/          4번 기사님 페이지
    api/             API (api/rooms/browse: 2번 전용, api/driver/: 4번 전용)
  components/
    MapView.tsx      지도 (Leaflet)
    PlaceSearchField.tsx  출발지·도착지 검색 입력 칸
    room/            3번 화면 부품 (방 정보, 요금, 메시지, 위치공유, 실시간 동기화)
    roomList/        2번 화면 부품 (방 카드, 필터, 방 등록)
    driver/          4번 화면 부품 (방 카드, 차 설정, 인승 선택)
  lib/
    fare.ts          요금 계산 (+ 테스트)
    match.ts         방 조건 매칭 (+ 테스트)
    regions.ts       지역 판단·요금 설정값
    moderation.ts    채팅 금지어 (+ 테스트)
    trust.ts         약속 지킴률
    geocode.ts       장소 검색 (서버, OpenStreetMap Nominatim)
    rooms.ts         방 데이터 가공 (서버)
    auth.ts          세션 로그인 (서버)
    roomList.ts      2번 방 목록 필터: 가까운·맞춤 (+ 테스트)
    eta.ts           시간대별 예상 도착 시간 (+ 테스트)
    driver.ts        기사님 규칙·수입·입력 검사 (+ 테스트)
    driverAreas.ts   운행 지역 나라·도시·구 (+ 테스트)
    driverServer.ts  기사님 API 도우미 (서버)
```

// 4번 파트(기사님): 운행 지역 — 나라 → 도시 → 구 (순수 함수, 단위 테스트: driverAreas.test.ts)
//
// 방의 출발지 좌표가 어느 도시·구에 속하는지는 "가장 가까운 기준점"으로 판단한다.
// 구마다 기준점(구청 근처 등)을 하나 이상 두고, 도시 반경 안에서 가장 가까운 기준점의 구로 정한다.
// 경계와 정확히 일치하지는 않는 데모용 근사값이다. 도시·구는 아래 목록에 추가하면 된다.

export interface District {
  id: string;
  name: string;
  points: [number, number][]; // 기준점 [위도, 경도]
}

export interface City {
  id: string;
  name: string;
  center: [number, number];
  radiusKm: number;      // 중심에서 이 거리 안이면 이 도시
  districts: District[]; // 비어 있으면 구 선택 없이 "전체"만
}

export interface Country {
  id: string;
  name: string;
  cities: City[];
}

const d = (id: string, name: string, ...points: [number, number][]): District => ({ id, name, points });

export const COUNTRIES: Country[] = [
  {
    id: "kr",
    name: "대한민국",
    cities: [
      {
        id: "seoul",
        name: "서울",
        center: [37.5665, 126.978],
        radiusKm: 22,
        districts: [
          d("gangnam", "강남구", [37.5172, 127.0473]),
          d("gangdong", "강동구", [37.5301, 127.1238]),
          d("gangbuk", "강북구", [37.6396, 127.0257]),
          d("gangseo", "강서구", [37.5509, 126.8495], [37.5586, 126.7945]),
          d("gwanak", "관악구", [37.4784, 126.9516]),
          d("gwangjin", "광진구", [37.5385, 127.0823]),
          d("guro", "구로구", [37.4954, 126.8874]),
          d("geumcheon", "금천구", [37.4569, 126.8955]),
          d("nowon", "노원구", [37.6542, 127.0568]),
          d("dobong", "도봉구", [37.6688, 127.0471]),
          d("dongdaemun", "동대문구", [37.5744, 127.0396]),
          d("dongjak", "동작구", [37.5124, 126.9393]),
          d("mapo", "마포구", [37.5663, 126.9019]),
          d("seodaemun", "서대문구", [37.5791, 126.9368]),
          d("seocho", "서초구", [37.4837, 127.0324]),
          d("seongdong", "성동구", [37.5634, 127.0369]),
          d("seongbuk", "성북구", [37.5894, 127.0167]),
          d("songpa", "송파구", [37.5145, 127.1059]),
          d("yangcheon", "양천구", [37.517, 126.8664]),
          d("yeongdeungpo", "영등포구", [37.5264, 126.8962]),
          d("yongsan", "용산구", [37.5326, 126.9905]),
          d("eunpyeong", "은평구", [37.6027, 126.9291]),
          d("jongno", "종로구", [37.5735, 126.979]),
          d("jung", "중구", [37.5641, 126.9979]),
          d("jungnang", "중랑구", [37.6063, 127.0927]),
        ],
      },
      {
        id: "busan",
        name: "부산",
        center: [35.1796, 129.0756],
        radiusKm: 28,
        districts: [
          d("gangseo", "강서구", [35.2122, 128.9806], [35.1796, 128.9382]),
          d("geumjeong", "금정구", [35.2429, 129.0922]),
          d("gijang", "기장군", [35.2446, 129.2222], [35.1884, 129.2233]),
          d("nam", "남구", [35.1366, 129.0843]),
          d("dong", "동구", [35.1293, 129.0454], [35.1151, 129.0422]),
          d("dongnae", "동래구", [35.2049, 129.0837]),
          d("busanjin", "부산진구", [35.1629, 129.0532]),
          d("buk", "북구", [35.1972, 128.9903]),
          d("sasang", "사상구", [35.1527, 128.991]),
          d("saha", "사하구", [35.1046, 128.9748], [35.0975, 129.0106]),
          d("seo", "서구", [35.0979, 129.0243]),
          d("suyeong", "수영구", [35.1455, 129.1131], [35.1532, 129.1187]),
          d("yeonje", "연제구", [35.1762, 129.0799]),
          d("yeongdo", "영도구", [35.0911, 129.0679]),
          d("jung", "중구", [35.1063, 129.0323]),
          d("haeundae", "해운대구", [35.1631, 129.1636], [35.1587, 129.1604]),
        ],
      },
      {
        id: "incheon",
        name: "인천",
        center: [37.4563, 126.7052],
        radiusKm: 30,
        districts: [
          d("gyeyang", "계양구", [37.5372, 126.7376]),
          d("namdong", "남동구", [37.4473, 126.7314]),
          d("dong", "동구", [37.4739, 126.6432]),
          d("michuhol", "미추홀구", [37.4635, 126.6505]),
          d("bupyeong", "부평구", [37.507, 126.7219]),
          d("seo", "서구", [37.5455, 126.6759]),
          d("yeonsu", "연수구", [37.41, 126.6783]),
          d("jung", "중구(공항)", [37.4738, 126.6217], [37.4602, 126.4407]),
        ],
      },
      {
        id: "daejeon",
        name: "대전",
        center: [36.3504, 127.3845],
        radiusKm: 20,
        districts: [
          d("daedeok", "대덕구", [36.3467, 127.4156], [36.3990, 127.4200]),
          d("dong", "동구", [36.312, 127.4548], [36.3320, 127.4340]),
          d("seo", "서구", [36.3554, 127.3838], [36.3000, 127.3500]),
          d("yuseong", "유성구", [36.3624, 127.3563], [36.3840, 127.3200], [36.4200, 127.3900]),
          d("jung", "중구", [36.3255, 127.4214]),
        ],
      },
      {
        id: "daegu",
        name: "대구",
        center: [35.8714, 128.6014],
        radiusKm: 25,
        districts: [
          d("nam", "남구", [35.846, 128.5974]),
          d("dalseo", "달서구", [35.8299, 128.5326]),
          d("dalseong", "달성군", [35.7746, 128.4314]),
          d("dong", "동구", [35.8866, 128.6355], [35.8790, 128.6280]),
          d("buk", "북구", [35.8858, 128.5828]),
          d("seo", "서구", [35.8718, 128.5592]),
          d("suseong", "수성구", [35.8582, 128.6306]),
          d("jung", "중구", [35.8693, 128.6062]),
        ],
      },
      {
        id: "gwangju",
        name: "광주",
        center: [35.1595, 126.8526],
        radiusKm: 20,
        districts: [
          d("gwangsan", "광산구", [35.1396, 126.7937]),
          d("nam", "남구", [35.1328, 126.9026]),
          d("dong", "동구", [35.1461, 126.9232]),
          d("buk", "북구", [35.174, 126.912]),
          d("seo", "서구", [35.152, 126.8895]),
        ],
      },
      {
        id: "jeju",
        name: "제주",
        center: [33.38, 126.55],
        radiusKm: 60,
        districts: [
          d("jeju-si", "제주시", [33.4996, 126.5312], [33.507, 126.4927], [33.4630, 126.3300], [33.4100, 126.2700], [33.5300, 126.6300], [33.5200, 126.8500]),
          d("seogwipo-si", "서귀포시", [33.2541, 126.56], [33.25, 126.412], [33.2200, 126.2500], [33.2800, 126.7200], [33.3300, 126.8300], [33.459, 126.9425]),
        ],
      },
      { id: "gangneung", name: "강릉", center: [37.78, 128.92], radiusKm: 30, districts: [] },
      { id: "gyeongju", name: "경주", center: [35.82, 129.25], radiusKm: 30, districts: [] },
      // 위 도시 밖의 국내 어디든
      { id: "kr-etc", name: "그 밖의 국내", center: [36.4, 127.9], radiusKm: 0, districts: [] },
    ],
  },
  {
    id: "jp",
    name: "일본",
    cities: [
      {
        id: "osaka",
        name: "오사카",
        center: [34.62, 135.42],
        radiusKm: 60,
        districts: [
          d("kita", "기타구(우메다)", [34.7055, 135.4983], [34.7025, 135.4959]),
          d("chuo", "주오구(난바·도톤보리)", [34.6812, 135.51], [34.6687, 135.5013], [34.6873, 135.5262]),
          d("nishi", "니시구", [34.6763, 135.4862]),
          d("naniwa", "나니와구", [34.6595, 135.4995]),
          d("tennoji", "덴노지구", [34.6537, 135.5178]),
          d("abeno", "아베노구", [34.6389, 135.5185]),
          d("konohana", "고노하나구(USJ)", [34.683, 135.4523], [34.6654, 135.4323]),
          d("minato", "미나토구", [34.664, 135.461]),
          d("yodogawa", "요도가와구", [34.7215, 135.4855]),
          d("suminoe", "스미노에구", [34.6098, 135.4826]),
          d("izumisano", "이즈미사노(간사이공항)", [34.434, 135.27], [34.432, 135.2304]),
        ],
      },
    ],
  },
  {
    id: "vn",
    name: "베트남",
    cities: [
      {
        id: "danang",
        name: "다낭",
        center: [16.0, 108.2],
        radiusKm: 60,
        districts: [
          d("hai-chau", "하이쩌우", [16.0471, 108.2068], [16.0544, 108.2022], [16.068, 108.224]),
          d("thanh-khe", "탄케", [16.064, 108.188]),
          d("son-tra", "선짜(미케비치)", [16.086, 108.244], [16.061, 108.247]),
          d("ngu-hanh-son", "응우한선(오행산)", [16.0, 108.256], [16.0036, 108.264]),
          d("lien-chieu", "리엔찌에우", [16.075, 108.15]),
          d("cam-le", "깜레", [16.015, 108.2]),
          d("hoa-vang", "호아방(바나힐)", [15.99, 108.05], [15.9977, 107.988]),
          d("hoi-an", "호이안", [15.8801, 108.338]),
        ],
      },
    ],
  },
  {
    id: "th",
    name: "태국",
    cities: [
      {
        id: "bangkok",
        name: "방콕",
        center: [13.75, 100.56],
        radiusKm: 60,
        districts: [
          d("phra-nakhon", "프라나콘(왕궁·카오산)", [13.7563, 100.495], [13.759, 100.497], [13.75, 100.4913]),
          d("pathum-wan", "빠툼완(시암)", [13.7445, 100.53], [13.7456, 100.5347]),
          d("chatuchak", "짜뚜짝", [13.828, 100.559], [13.7999, 100.55]),
          d("watthana", "왓타나(수쿰빗)", [13.742, 100.585]),
          d("bang-rak", "방락(실롬)", [13.726, 100.524]),
          d("khlong-toei", "클롱떠이", [13.712, 100.56]),
          d("huai-khwang", "후아이쾅", [13.77, 100.574]),
          d("don-mueang", "돈므앙(공항)", [13.913, 100.596], [13.9126, 100.6068]),
          d("suvarnabhumi", "수완나품공항(방플리)", [13.69, 100.7501]),
        ],
      },
    ],
  },
];

export interface AreaRef {
  countryId: string;
  cityId: string;
  districtId: string | null;
}

export function findCity(cityId: string | null | undefined): { country: Country; city: City } | null {
  if (!cityId) return null;
  for (const country of COUNTRIES) {
    const city = country.cities.find((c) => c.id === cityId);
    if (city) return { country, city };
  }
  return null;
}

export function findDistrict(cityId: string | null | undefined, districtId: string | null | undefined): District | null {
  if (!districtId) return null;
  return findCity(cityId)?.city.districts.find((x) => x.id === districtId) ?? null;
}

function km(lat1: number, lng1: number, lat2: number, lng2: number) {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const a =
    Math.sin(toRad(lat2 - lat1) / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(toRad(lng2 - lng1) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

const inKorea = (lat: number, lng: number) => lat >= 33.0 && lat <= 38.7 && lng >= 124.5 && lng <= 131.0;

/** 좌표가 속한 나라·도시·구 (서비스 밖이면 null) */
export function resolveArea(lat: number, lng: number): AreaRef | null {
  let best: { country: Country; city: City; dist: number } | null = null;
  for (const country of COUNTRIES) {
    for (const city of country.cities) {
      if (city.radiusKm <= 0) continue;
      const dist = km(lat, lng, city.center[0], city.center[1]);
      if (dist <= city.radiusKm && (!best || dist < best.dist)) best = { country, city, dist };
    }
  }
  if (!best) {
    if (inKorea(lat, lng)) return { countryId: "kr", cityId: "kr-etc", districtId: null };
    return null;
  }
  let districtId: string | null = null;
  let bestD = Infinity;
  for (const dist of best.city.districts) {
    for (const [plat, plng] of dist.points) {
      const k = km(lat, lng, plat, plng);
      if (k < bestD) {
        bestD = k;
        districtId = dist.id;
      }
    }
  }
  return { countryId: best.country.id, cityId: best.city.id, districtId };
}

/** 기사님이 설정한 운행 지역에 방이 들어가는지 (도시 null = 전체, 구 null = 도시 전체) */
export function inServiceArea(area: AreaRef | null, cityId: string | null, districtId: string | null): boolean {
  if (!cityId) return true;
  if (!area || area.cityId !== cityId) return false;
  if (!districtId) return true;
  return area.districtId === districtId;
}

/** "서울 노원구" / "제주 전체" / "전체 지역" */
export function areaLabel(cityId: string | null | undefined, districtId: string | null | undefined): string {
  const c = findCity(cityId);
  if (!c) return "전체 지역";
  const dist = findDistrict(cityId, districtId);
  return dist ? `${c.city.name} ${dist.name}` : `${c.city.name} 전체`;
}

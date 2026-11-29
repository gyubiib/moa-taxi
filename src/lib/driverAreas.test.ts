import { describe, expect, it } from "vitest";
import { areaLabel, COUNTRIES, inServiceArea, resolveArea } from "./driverAreas";
import { REGIONS } from "./regions";

describe("resolveArea", () => {
  it("서울 노원구·대전 유성구", () => {
    expect(resolveArea(37.6542, 127.0568)).toEqual({ countryId: "kr", cityId: "seoul", districtId: "nowon" });
    expect(resolveArea(36.3624, 127.3563)).toEqual({ countryId: "kr", cityId: "daejeon", districtId: "yuseong" });
  });
  it("공항·관광지", () => {
    expect(resolveArea(35.1796, 128.9382)?.districtId).toBe("gangseo"); // 김해공항
    expect(resolveArea(35.1587, 129.1604)?.districtId).toBe("haeundae");
    expect(resolveArea(33.507, 126.4927)?.districtId).toBe("jeju-si"); // 제주공항
    expect(resolveArea(33.459, 126.9425)?.districtId).toBe("seogwipo-si"); // 성산일출봉
    expect(resolveArea(33.394, 126.2397)?.districtId).toBe("jeju-si"); // 협재
    expect(resolveArea(34.432, 135.2304)?.districtId).toBe("izumisano"); // 간사이공항
    expect(resolveArea(15.8801, 108.338)?.districtId).toBe("hoi-an");
    expect(resolveArea(13.759, 100.497)?.districtId).toBe("phra-nakhon"); // 카오산
  });
  it("구가 없는 도시, 그 밖의 국내, 서비스 밖", () => {
    expect(resolveArea(37.7636, 128.8996)).toEqual({ countryId: "kr", cityId: "gangneung", districtId: null });
    expect(resolveArea(36.99, 127.93)).toEqual({ countryId: "kr", cityId: "kr-etc", districtId: null }); // 충주 근처
    expect(resolveArea(40.71, -74.0)).toBeNull();
  });
  it("데모 지역의 대표 장소는 모두 어느 도시엔가 들어간다", () => {
    for (const r of REGIONS) for (const p of r.places) expect(resolveArea(p.lat, p.lng), p.name).not.toBeNull();
  });
});

describe("inServiceArea / areaLabel", () => {
  const nowon = { countryId: "kr", cityId: "seoul", districtId: "nowon" };
  it("도시 미설정 = 전체, 구 미설정 = 도시 전체", () => {
    expect(inServiceArea(nowon, null, null)).toBe(true);
    expect(inServiceArea(nowon, "seoul", null)).toBe(true);
    expect(inServiceArea(nowon, "seoul", "nowon")).toBe(true);
    expect(inServiceArea(nowon, "seoul", "gangnam")).toBe(false);
    expect(inServiceArea(nowon, "busan", null)).toBe(false);
    expect(inServiceArea(null, "seoul", null)).toBe(false);
  });
  it("라벨", () => {
    expect(areaLabel(null, null)).toBe("전체 지역");
    expect(areaLabel("seoul", null)).toBe("서울 전체");
    expect(areaLabel("daejeon", "yuseong")).toBe("대전 유성구");
  });
  it("id 중복 없음", () => {
    const cities = COUNTRIES.flatMap((c) => c.cities.map((x) => x.id));
    expect(new Set(cities).size).toBe(cities.length);
    for (const c of COUNTRIES.flatMap((x) => x.cities)) {
      const ids = c.districts.map((d) => d.id);
      expect(new Set(ids).size, c.name).toBe(ids.length);
    }
  });
});

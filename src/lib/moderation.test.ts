import { describe, expect, it } from "vitest";
import { checkMessage } from "./moderation";

const blocked = (t: string) => checkMessage(t).ok === false;
const reason = (t: string) => {
  const r = checkMessage(t);
  return r.ok ? null : r.reason;
};

describe("욕설 차단", () => {
  it.each(["시발 왜 안와", "씨발", "ㅅㅂ 늦네", "병신같이", "개새끼", "존나 덥다", "지랄하네", "미친놈아", "꺼져", "fuck you", "Shit", "꺼져", "니미 뭐야"])(
    "%s → 차단",
    (t) => expect(reason(t)).toBe("profanity"),
  );

  it.each(["시.발", "ㅅ ㅂ", "씨1발", "병 신", "개-새-끼", "f*u*c*k"])("우회 표현 %s → 차단", (t) => expect(reason(t)).toBe("profanity"));

  it.each(["시발점에서 만나요", "시바견 키워요", "새끼손가락 다쳤어요", "스위치 가져왔어요", "후레쉬 켜 주세요", "어머니 미리 도착하셨어요", "그 애 미국 사람이에요", "휴대폰이 꺼져 있었어요"])(
    "정상 단어 %s → 통과",
    (t) => expect(blocked(t)).toBe(false),
  );
});

describe("이성 만남·데이트 목적 차단", () => {
  it.each([
    "저희 2대2 데이트할까요?",
    "2:2로 놀아요",
    "3 대 3 미팅 어때요",
    "끝나고 술 한잔 하실 분",
    "번호 따도 되나요",
    "여친 구해요",
    "애인 있으세요?",
    "소개팅 해드릴까요",
    "이쁘시네요 ㅎㅎ",
  ])("%s → 차단", (t) => expect(reason(t)).toBe("dating"));
});

describe("일반 대화는 통과", () => {
  it.each([
    "공항 3번 게이트 앞에서 만나요!",
    "저희는 2명이에요",
    "택시 2대 2시에 오나요?",
    "10분 정도 늦을 것 같아요 죄송해요",
    "캐리어가 2개 있어요",
    "성산일출봉 2:30 도착 예정이에요",
    "모텔 앞에서 만나요",
    "같이 자리 잡아둘게요",
    "호텔 부킹 확인했어요",
    "어머니랑 같이 가요",
    "기사님 감사합니다 😊",
  ])("%s → 통과", (t) => expect(checkMessage(t)).toEqual({ ok: true }));
});

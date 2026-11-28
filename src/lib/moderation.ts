// 채팅 금지어 검사 (서버에서 반드시 검사하고, 화면에서도 미리 검사해 바로 안내한다)
// 1) 욕설·비속어  2) 이성 만남·데이트 목적 표현

export type ModerationResult =
  | { ok: true }
  | { ok: false; reason: "profanity" | "dating"; message: string };

const MESSAGES = {
  profanity: "욕설이나 비속어가 포함되어 있어 보낼 수 없어요.",
  dating: "MOA TAXI는 이동을 위한 합승 서비스예요. 이성 만남·데이트 목적의 메시지는 보낼 수 없어요.",
} as const;

/** 욕설 (공백·특수문자·숫자를 지운 문장에서 찾는다) */
const PROFANITY = [
  // 시발 계열
  "시발", "씨발", "씨빨", "시빨", "씨바", "씨팔", "시팔", "씌발", "쒸발", "슈발", "시이발", "씨이발", "ㅅㅂ", "ㅆㅂ", "ㅅ발", "시ㅂ", "씨ㅂ",
  // 병신 계열
  "병신", "븅신", "빙신", "병싄", "ㅂㅅ", "ㅄ",
  // 개새끼 계열
  "개새끼", "개새기", "개색기", "개색히", "개세끼", "개섀끼", "새끼", "새기야", "색히", "ㅅㄲ", "ㄱㅅㄲ",
  // 좆·존나 계열
  "좆", "존나", "졸라", "ㅈㄴ", "ㅈ같", "좃같", "조까", "좆까",
  // 기타
  "지랄", "ㅈㄹ", "미친놈", "미친년", "미친새", "미친개", "또라이", "닥쳐", "엿먹", "느금", "니애미", "느개비", "애비없", "썅", "쌍놈", "쌍년",
  "염병", "옘병", "엠창", "개같", "개좆", "걸레같", "창녀", "호로새", "후레자식", "찐따", "한남충", "김치녀", "된장녀", "틀딱",
  // 영어
  "fuck", "fck", "shit", "bitch", "asshole", "motherfucker", "dick", "pussy", "bastard", "cunt", "wtf", "stfu",
];

/**
 * 띄어쓰기를 지우면 정상 문장과 헷갈리는 짧은 욕설은 "낱말의 시작"에서만 찾는다.
 * 예: "어머니 미리" → 붙이면 "니미", "불이 꺼져 있어요"
 */
const PROFANITY_WORD_START = ["니미", "애미", "등신", "호로", "후레"];
/** 문장의 마지막 낱말일 때만 욕설 (예: "너 꺼져"는 욕, "휴대폰이 꺼져 있어요"는 정상) */
const PROFANITY_LAST_WORD = ["꺼져", "꺼져라", "꺼지라고"];

/** 욕설 목록에 걸리지만 정상적인 단어 (검사 전에 지운다) */
const ALLOWED = ["시발점", "시발역", "시바견", "새끼손가락", "새끼발가락", "애비뉴", "스위치", "dickens", "shitake", "지랄탄", "호로록", "후레쉬", "후레시"];

/** 이성 만남·데이트 목적 표현 */
const DATING = [
  "데이트", "소개팅", "헌팅", "원나잇", "썸타", "썸탈", "썸타요", "플러팅", "연애하", "사귀", "커플되", "만남추구",
  "여친구", "남친구", "여자친구구", "남자친구구", "애인구", "애인있", "여친있", "남친있", "애인없", "여친없", "남친없",
  "번호따", "번따", "꼬시", "꼬셔", "같이자요", "같이잘래", "같이잘까", "술한잔", "같이술", "술마실분", "술드실분", "클럽같이",
  "이쁘시네", "예쁘시네", "잘생기셨", "몇살이세요", "나이가어떻게", "이상형",
];

/** "2대2", "2:2", "3 대 3" + 만남 관련 단어 */
const GROUP_MEETING = /(\d)\s*(대|:|vs)\s*(\d)\s*(로|으로)?\s*(데이트|미팅|만남|만나|놀|술|합석|친구|헌팅|소개)/i;

function compact(text: string, keepDigits: boolean) {
  const lower = text.toLowerCase().normalize("NFC");
  // 글자 사이에 끼워 넣은 공백·기호(숫자 포함 옵션)를 지운다: "시.발", "ㅅ ㅂ", "씨1발"
  return lower.replace(keepDigits ? /[^\p{L}\d:]/gu : /[^\p{L}]/gu, "");
}

/** 띄어쓰기 기준 낱말 목록 (기호만 지움) */
function words(text: string) {
  return text
    .toLowerCase()
    .normalize("NFC")
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}]/gu, ""))
    .filter(Boolean);
}

export function checkMessage(text: string): ModerationResult {
  let noDigits = compact(text, false);
  for (const word of ALLOWED) noDigits = noDigits.split(word).join("");
  const tokens = words(text).filter((t) => !ALLOWED.some((a) => t.startsWith(a)));
  const lastWord = tokens[tokens.length - 1] ?? "";
  if (
    PROFANITY.some((w) => noDigits.includes(w)) ||
    tokens.some((t) => PROFANITY_WORD_START.some((w) => t.startsWith(w))) ||
    PROFANITY_LAST_WORD.includes(lastWord)
  ) {
    return { ok: false, reason: "profanity", message: MESSAGES.profanity };
  }

  const withDigits = compact(text, true);
  if (DATING.some((w) => withDigits.includes(w)) || GROUP_MEETING.test(text) || GROUP_MEETING.test(withDigits)) {
    return { ok: false, reason: "dating", message: MESSAGES.dating };
  }
  return { ok: true };
}

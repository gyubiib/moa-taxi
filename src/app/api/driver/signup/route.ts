// 4번 파트: 기사님 회원가입 (승객 가입 API /api/auth/signup 은 그대로 둔다)
// body: { email, password, name, licenseNo, carModel, carNumber, seatCount, signupCode }
import bcrypt from "bcryptjs";
import { ApiError, handle, json, readJson } from "@/lib/api";
import { createSession, toPublicUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { checkCarModel, checkCarNumber, checkLicense, checkSeatCount } from "@/lib/driver";
import { DRIVER_SIGNUP_CODE } from "@/lib/driverServer";
import { checkMessage } from "@/lib/moderation";

interface Body {
  email?: string;
  password?: string;
  name?: string;
  licenseNo?: string;
  carModel?: string;
  carNumber?: string;
  seatCount?: number;
  signupCode?: string;
}

export const POST = handle(async (req: Request) => {
  const b = await readJson<Body>(req);
  const email = String(b.email ?? "").trim().toLowerCase();
  const password = String(b.password ?? "");
  const name = String(b.name ?? "").trim();
  const licenseNo = String(b.licenseNo ?? "").trim();
  const carModel = String(b.carModel ?? "").trim();
  const carNumber = String(b.carNumber ?? "").trim();
  const seatCount = Number(b.seatCount);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError(400, "이메일 형식이 올바르지 않아요.");
  if (password.length < 6) throw new ApiError(400, "비밀번호는 6자 이상이어야 해요.");
  if (name.length < 2 || name.length > 12) throw new ApiError(400, "이름은 2~12자로 입력해 주세요.");
  if (!checkMessage(name).ok) throw new ApiError(400, "사용할 수 없는 이름이에요. 다른 이름을 입력해 주세요.");
  for (const err of [checkLicense(licenseNo), checkCarModel(carModel), checkCarNumber(carNumber), checkSeatCount(seatCount)]) {
    if (err) throw new ApiError(400, err);
  }
  if (String(b.signupCode ?? "").trim().toUpperCase() !== DRIVER_SIGNUP_CODE.toUpperCase()) {
    throw new ApiError(403, "기사님 가입 코드가 맞지 않아요. 운영팀에서 받은 코드를 입력해 주세요.");
  }

  if (await db.user.findUnique({ where: { email } })) throw new ApiError(409, "이미 가입된 이메일이에요.");

  const user = await db.user.create({
    data: {
      email,
      name,
      passwordHash: await bcrypt.hash(password, 10),
      role: "DRIVER",
      licenseNo,
      carModel,
      carNumber,
      seatCount,
    },
  });
  await createSession(user.id);
  return json({ user: toPublicUser(user) }, 201);
});

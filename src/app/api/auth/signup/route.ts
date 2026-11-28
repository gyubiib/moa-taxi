import bcrypt from "bcryptjs";
import { ApiError, handle, json, readJson } from "@/lib/api";
import { createSession, toPublicUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { checkMessage } from "@/lib/moderation";

// 승객 회원가입 (기사님 가입은 4번 파트 담당)
export const POST = handle(async (req: Request) => {
  const body = await readJson<{ email?: string; password?: string; name?: string }>(req);
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const name = String(body.name ?? "").trim();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError(400, "이메일 형식이 올바르지 않아요.");
  if (password.length < 6) throw new ApiError(400, "비밀번호는 6자 이상이어야 해요.");
  if (name.length < 2 || name.length > 12) throw new ApiError(400, "이름(닉네임)은 2~12자로 입력해 주세요.");
  if (!checkMessage(name).ok) throw new ApiError(400, "사용할 수 없는 이름이에요. 다른 이름을 입력해 주세요.");

  const exists = await db.user.findUnique({ where: { email } });
  if (exists) throw new ApiError(409, "이미 가입된 이메일이에요.");

  const user = await db.user.create({
    data: { email, name, passwordHash: await bcrypt.hash(password, 10), role: "PASSENGER" },
  });
  await createSession(user.id);
  return json({ user: toPublicUser(user) }, 201);
});

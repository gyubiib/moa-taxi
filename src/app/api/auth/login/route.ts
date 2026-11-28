import bcrypt from "bcryptjs";
import { ApiError, handle, json, readJson } from "@/lib/api";
import { createSession, toPublicUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const POST = handle(async (req: Request) => {
  const body = await readJson<{ email?: string; password?: string }>(req);
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  if (!email || !password) throw new ApiError(400, "이메일과 비밀번호를 입력해 주세요.");

  const user = await db.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new ApiError(401, "이메일 또는 비밀번호가 맞지 않아요.");
  }
  await createSession(user.id);
  return json({ user: toPublicUser(user) });
});

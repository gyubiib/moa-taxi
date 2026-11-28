import { ApiError, handle, json, readJson } from "@/lib/api";
import { createSession, toPublicUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { trustOf } from "@/lib/trust";

// 데모 계정 목록 (로그인 화면 버튼용)
export const GET = handle(async () => {
  const users = await db.user.findMany({
    where: { demoKey: { not: null } },
    orderBy: { demoKey: "asc" },
  });
  return json({
    accounts: users.map((u) => ({ key: u.demoKey, name: u.name, role: u.role, trust: trustOf(u) })),
  });
});

// 데모 계정으로 바로 로그인
export const POST = handle(async (req: Request) => {
  const { key } = await readJson<{ key?: string }>(req);
  if (!key) throw new ApiError(400, "데모 계정을 선택해 주세요.");
  const user = await db.user.findUnique({ where: { demoKey: key } });
  if (!user) throw new ApiError(404, "데모 계정을 찾을 수 없어요. npm run db:reset 으로 데이터를 다시 만들어 주세요.");
  await createSession(user.id);
  return json({ user: toPublicUser(user) });
});

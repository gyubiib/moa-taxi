import "server-only";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "./db";
import { trustOf, type Trust } from "./trust";

export const SESSION_COOKIE = "moa_session";
const SESSION_DAYS = 30;

export type PublicUser = {
  id: string;
  email: string;
  name: string;
  role: string;
  trust: Trust;
  carModel: string | null;
  carNumber: string | null;
};

export function toPublicUser(u: {
  id: string;
  email: string;
  name: string;
  role: string;
  rideCount: number;
  onTimeCount: number;
  carModel: string | null;
  carNumber: string | null;
}): PublicUser {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    trust: trustOf(u),
    carModel: u.carModel,
    carNumber: u.carNumber,
  };
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.session.create({ data: { id: token, userId, expiresAt } });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { id: token } });
  store.delete(SESSION_COOKIE);
}

/** 현재 로그인한 사용자 (없으면 null) */
export async function getCurrentUser() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({ where: { id: token }, include: { user: true } });
  if (!session || session.expiresAt < new Date()) return null;
  return session.user;
}

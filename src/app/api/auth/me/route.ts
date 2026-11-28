import { handle, json, requireUser } from "@/lib/api";
import { toPublicUser } from "@/lib/auth";

export const GET = handle(async () => {
  const user = await requireUser();
  return json({ user: toPublicUser(user) });
});

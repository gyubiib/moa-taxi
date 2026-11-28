import "server-only";
import { getCurrentUser } from "./auth";

/** API에서 사용자에게 보여줄 에러 */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function json(data: unknown, status = 200) {
  return Response.json(data, { status });
}

/** 핸들러를 감싸 에러를 { error: "메시지" } JSON으로 돌려준다 */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof ApiError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: "서버에서 문제가 발생했어요. 잠시 후 다시 시도해 주세요." }, 500);
    }
  };
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new ApiError(401, "로그인이 필요해요.");
  return user;
}

export async function readJson<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new ApiError(400, "요청 형식이 올바르지 않아요.");
  }
}

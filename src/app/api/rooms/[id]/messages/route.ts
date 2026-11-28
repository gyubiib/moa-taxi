import { ApiError, handle, json, readJson, requireUser } from "@/lib/api";
import { db } from "@/lib/db";
import { checkMessage } from "@/lib/moderation";
import { canChat, findRoom, toMessageDto } from "@/lib/rooms";

const userSelect = { select: { id: true, name: true } } as const;

/** 채팅 메시지. ?after=마지막으로 받은 id 이후 것만 돌려준다 (1.5초 간격 갱신용) */
export const GET = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const room = await findRoom(id);
  if (!canChat(room, user.id)) throw new ApiError(403, "방에 참여해야 채팅을 볼 수 있어요.");

  const after = Number(new URL(req.url).searchParams.get("after")) || 0;
  const messages = await db.message.findMany({
    where: { roomId: id, id: { gt: after } },
    include: { user: userSelect },
    orderBy: { id: "asc" },
    take: 200,
  });
  return json({ messages: messages.map(toMessageDto) });
});

/** 텍스트 또는 위치 메시지 보내기. body: { type: "TEXT", text } | { type: "LOCATION", lat, lng, text? } */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const room = await findRoom(id);
  if (!canChat(room, user.id)) throw new ApiError(403, "방에 참여해야 채팅할 수 있어요.");

  const b = await readJson<{ type?: string; text?: string; lat?: number; lng?: number }>(req);
  let data: { type: string; text?: string; lat?: number; lng?: number };

  if (b.type === "LOCATION") {
    const lat = Number(b.lat);
    const lng = Number(b.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      throw new ApiError(400, "위치 정보가 올바르지 않아요.");
    }
    const label = String(b.text ?? "").slice(0, 100);
    const check = label ? checkMessage(label) : ({ ok: true } as const);
    if (!check.ok) throw new ApiError(400, check.message);
    data = { type: "LOCATION", lat, lng, text: label || undefined };
  } else {
    const text = String(b.text ?? "").trim();
    if (!text) throw new ApiError(400, "메시지를 입력해 주세요.");
    if (text.length > 500) throw new ApiError(400, "메시지는 500자까지 보낼 수 있어요.");
    // 금지어(욕설, 이성 만남 목적 표현)는 서버에서 반드시 막는다
    const check = checkMessage(text);
    if (!check.ok) throw new ApiError(400, check.message);
    data = { type: "TEXT", text };
  }

  const msg = await db.message.create({
    data: { ...data, roomId: id, userId: user.id },
    include: { user: userSelect },
  });
  return json({ message: toMessageDto(msg) }, 201);
});

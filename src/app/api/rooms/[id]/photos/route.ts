import { ApiError, handle, json, requireUser } from "@/lib/api";
import { db } from "@/lib/db";
import { canChat, findRoom, toMessageDto } from "@/lib/rooms";

const MAX_BYTES = 3 * 1024 * 1024; // 브라우저에서 줄여서 보내므로 3MB면 충분
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/gif"];

/** 사진 보내기 (multipart/form-data, 필드명 photo) */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const room = await findRoom(id);
  if (!canChat(room, user.id)) throw new ApiError(403, "방에 참여해야 사진을 보낼 수 있어요.");

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new ApiError(400, "사진을 읽을 수 없어요.");
  }
  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0) throw new ApiError(400, "사진을 선택해 주세요.");
  if (!ALLOWED.includes(file.type)) throw new ApiError(400, "JPG, PNG, WEBP, GIF 사진만 보낼 수 있어요.");
  if (file.size > MAX_BYTES) throw new ApiError(413, "사진 용량이 너무 커요 (최대 3MB).");

  const data = Buffer.from(await file.arrayBuffer());
  const msg = await db.message.create({
    data: {
      room: { connect: { id } },
      user: { connect: { id: user.id } },
      type: "IMAGE",
      image: { create: { mime: file.type, data } },
    },
    include: { user: { select: { id: true, name: true } } },
  });
  return json({ message: toMessageDto(msg) }, 201);
});

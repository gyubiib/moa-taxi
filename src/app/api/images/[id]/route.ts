import { ApiError, handle, requireUser } from "@/lib/api";
import { db } from "@/lib/db";

export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  await requireUser();
  const { id } = await ctx.params;
  const image = await db.image.findUnique({ where: { id } });
  if (!image) throw new ApiError(404, "사진을 찾을 수 없어요.");
  return new Response(new Uint8Array(image.data), {
    headers: {
      "Content-Type": image.mime,
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
});

import { handleUpload } from "@vercel/blob/client";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { quoteUploadPolicy } from "@/lib/blob";
import { clientKey, createRateLimiter } from "@/lib/rate-limit";

export const runtime = "nodejs";

const allow = createRateLimiter(3, 1);

const tokenRequestSchema = z.object({
  type: z.literal("blob.generate-client-token"),
  payload: z.object({ pathname: z.string().max(300), multipart: z.boolean(), clientPayload: z.string().max(1000).nullable() }),
});

export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!allow(clientKey(request.headers))) return NextResponse.json({ error: "rate-limited" }, { status: 429 });
  const parsed = tokenRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad-request" }, { status: 400 });
  const body = parsed.data;
  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, _payload, multipart) => {
        const policy = quoteUploadPolicy(pathname, multipart, Date.now());
        if (!policy) throw new Error("upload refused");
        return policy;
      },
    });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.warn("upload token refused", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ error: "upload-refused" }, { status: 400 });
  }
}

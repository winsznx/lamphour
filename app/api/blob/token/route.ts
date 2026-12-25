import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse, type NextRequest } from "next/server";
import { clientKey, createRateLimiter } from "@/lib/rate-limit";

export const runtime = "nodejs";

const allow = createRateLimiter(5, 5);

export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!allow(clientKey(request.headers))) return NextResponse.json({ error: "rate-limited" }, { status: 429 });
  let body: HandleUploadBody;
  try {
    body = (await request.json()) as HandleUploadBody;
  } catch {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async () => ({
        allowedContentTypes: ["application/pdf"],
        maximumSizeInBytes: 30 * 1024 * 1024,
        addRandomSuffix: true,
      }),
    });
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "upload-refused" }, { status: 400 });
  }
}

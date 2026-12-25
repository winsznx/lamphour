import { del, get } from "@vercel/blob";
import { NextResponse, type NextRequest } from "next/server";
import { isQuoteBlobUrl, MAX_QUOTE_PDF_BYTES, storeIdFromToken } from "@/lib/blob";
import { readQuote, type QuoteInput } from "@/lib/reader";
import { clientKey, createRateLimiter } from "@/lib/rate-limit";
import { quoteRequestSchema, type QuoteResult } from "@/lib/schemas";

export const runtime = "nodejs";
export const maxDuration = 120;

const MAX_BASE64_CHARS = 4_400_000;
const allow = createRateLimiter(20, 10);

function reply(result: QuoteResult, status = 200): NextResponse<QuoteResult> {
  return NextResponse.json(result, { status, headers: { "Cache-Control": "no-store" } });
}

async function remove(url: string): Promise<void> {
  try {
    await del(url);
  } catch (error) {
    console.error("blob delete failed", error instanceof Error ? error.name : "unknown");
  }
}

/** Downloads the uploaded PDF and deletes it from the store straight away, whether or not the download worked. */
async function takeBlob(url: string): Promise<QuoteInput | null> {
  try {
    const result = await get(url, { access: "private", useCache: false });
    if (!result || result.statusCode !== 200) return null;
    const bytes = new Uint8Array(await new Response(result.stream).arrayBuffer());
    if (bytes.byteLength > MAX_QUOTE_PDF_BYTES) return null;
    return { kind: "pdf", data: Buffer.from(bytes).toString("base64") };
  } catch (error) {
    console.error("blob read failed", error instanceof Error ? error.name : "unknown");
    return null;
  } finally {
    await remove(url);
  }
}

export async function POST(request: NextRequest): Promise<NextResponse<QuoteResult>> {
  const allowed = allow(clientKey(request.headers));
  const parsed = quoteRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply({ kind: "error", error: allowed ? "bad-request" : "rate-limited" }, allowed ? 400 : 429);

  let input: QuoteInput | null;
  const data = parsed.data;
  if (data.kind === "blob") {
    const storeId = storeIdFromToken(process.env.BLOB_READ_WRITE_TOKEN);
    if (!storeId || !isQuoteBlobUrl(data.url, storeId)) return reply({ kind: "error", error: "bad-request" }, 400);
    if (!allowed) {
      await remove(data.url);
      return reply({ kind: "error", error: "rate-limited" }, 429);
    }
    input = await takeBlob(data.url);
    if (!input) return reply({ kind: "error", error: "upload-failed" }, 502);
  } else if (!allowed) {
    return reply({ kind: "error", error: "rate-limited" }, 429);
  } else if (data.kind === "image" || data.kind === "pdf") {
    if (data.data.length > MAX_BASE64_CHARS) return reply({ kind: "error", error: "too-large" }, 413);
    input = data;
  } else {
    input = data;
  }

  const result = await readQuote(input);
  return reply(result, result.kind === "error" ? (result.error === "rate-limited" ? 429 : 502) : 200);
}

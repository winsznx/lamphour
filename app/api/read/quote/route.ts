import { del, get } from "@vercel/blob";
import { NextResponse, type NextRequest } from "next/server";
import { readQuote, type QuoteInput } from "@/lib/claude";
import { clientKey, createRateLimiter } from "@/lib/rate-limit";
import { quoteRequestSchema, type QuoteResult } from "@/lib/schemas";

export const runtime = "nodejs";
export const maxDuration = 120;

const MAX_BASE64_CHARS = 4_400_000;
const MAX_BLOB_BYTES = 30 * 1024 * 1024;
const allow = createRateLimiter(20, 10);

function reply(result: QuoteResult, status = 200): NextResponse<QuoteResult> {
  return NextResponse.json(result, { status, headers: { "Cache-Control": "no-store" } });
}

function isOwnBlob(url: string): boolean {
  const host = new URL(url).hostname;
  return host.endsWith(".public.blob.vercel-storage.com") || host.endsWith(".blob.vercel-storage.com");
}

async function readBlob(url: string): Promise<QuoteInput | null> {
  try {
    const result = await get(url, { access: "private", useCache: false });
    if (!result || result.statusCode !== 200) return null;
    const bytes = new Uint8Array(await new Response(result.stream).arrayBuffer());
    if (bytes.byteLength > MAX_BLOB_BYTES) return null;
    return { kind: "pdf", data: Buffer.from(bytes).toString("base64") };
  } catch (error) {
    console.error("blob read failed", error instanceof Error ? error.name : "unknown");
    return null;
  } finally {
    await del(url).catch((error: unknown) => {
      console.error("blob delete failed", error instanceof Error ? error.name : "unknown");
    });
  }
}

export async function POST(request: NextRequest): Promise<NextResponse<QuoteResult>> {
  if (!allow(clientKey(request.headers))) return reply({ kind: "error", error: "rate-limited" }, 429);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return reply({ kind: "error", error: "bad-request" }, 400);
  }
  const parsed = quoteRequestSchema.safeParse(body);
  if (!parsed.success) return reply({ kind: "error", error: "bad-request" }, 400);

  let input: QuoteInput | null;
  const data = parsed.data;
  if (data.kind === "blob") {
    if (!isOwnBlob(data.url)) return reply({ kind: "error", error: "bad-request" }, 400);
    input = await readBlob(data.url);
    if (!input) return reply({ kind: "error", error: "too-large" }, 413);
  } else if (data.kind === "image" || data.kind === "pdf") {
    if (data.data.length > MAX_BASE64_CHARS) return reply({ kind: "error", error: "too-large" }, 413);
    input = data;
  } else {
    input = data;
  }

  const result = await readQuote(input);
  return reply(result, result.kind === "error" ? (result.error === "rate-limited" ? 429 : 502) : 200);
}

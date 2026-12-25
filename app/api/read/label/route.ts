import { NextResponse, type NextRequest } from "next/server";
import { readLabel } from "@/lib/claude";
import { clientKey, createRateLimiter } from "@/lib/rate-limit";
import { labelRequestSchema, type LabelResult } from "@/lib/schemas";

export const runtime = "nodejs";
export const maxDuration = 120;

const MAX_BASE64_CHARS = 4_400_000;
const allow = createRateLimiter(30, 20);

function reply(result: LabelResult, status = 200): NextResponse<LabelResult> {
  return NextResponse.json(result, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest): Promise<NextResponse<LabelResult>> {
  if (!allow(clientKey(request.headers))) return reply({ kind: "error", error: "rate-limited" }, 429);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return reply({ kind: "error", error: "bad-request" }, 400);
  }
  const parsed = labelRequestSchema.safeParse(body);
  if (!parsed.success) return reply({ kind: "error", error: "bad-request" }, 400);
  if (parsed.data.data.length > MAX_BASE64_CHARS) return reply({ kind: "error", error: "too-large" }, 413);

  const result = await readLabel(parsed.data);
  return reply(result, result.kind === "error" ? (result.error === "rate-limited" ? 429 : 502) : 200);
}

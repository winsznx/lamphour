import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ALBEDO, PANEL_AZIMUTH_OFFSET, PANEL_TILT } from "@/engine/assumptions";
import { fetchSun } from "@/lib/nasa-power";
import { clientKey, createRateLimiter } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

const THIRTY_DAYS = 30 * 24 * 60 * 60;
const allow = createRateLimiter(10, 10);

const querySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
  tz: z.coerce.number().int().min(-720).max(840),
  tilt: z.coerce.number().min(0).max(60).default(PANEL_TILT.likely),
  azimuth: z.coerce.number().min(-90).max(90).default(PANEL_AZIMUTH_OFFSET.likely),
});

export async function GET(request: NextRequest): Promise<NextResponse> {
  if (!allow(clientKey(request.headers))) {
    return NextResponse.json({ kind: "error", error: "rate-limited" }, { status: 429 });
  }
  const parsed = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ kind: "error", error: "bad-request" }, { status: 400 });

  const { lat, lon, tz, tilt, azimuth } = parsed.data;
  const result = await fetchSun({
    latitude: Math.round(lat * 10) / 10,
    longitude: Math.round(lon * 10) / 10,
    tilt,
    azimuthOffset: azimuth,
    albedo: ALBEDO.likely,
    utcOffsetMinutes: tz,
  });

  if (result.kind === "unavailable") {
    return NextResponse.json(result, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json(result, {
    headers: { "Cache-Control": `public, s-maxage=${THIRTY_DAYS}, stale-while-revalidate=86400` },
  });
}

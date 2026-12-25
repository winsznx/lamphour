import { z } from "zod";
import { typicalAndPoorDays, type HourlyWeather, type MonthDays, type PanelGeometry } from "@/engine/solar";

const BASE_URL = "https://power.larc.nasa.gov/api/temporal/hourly/point";
const PARAMETERS = ["ALLSKY_SFC_SW_DWN", "ALLSKY_SFC_SW_DNI", "ALLSKY_SFC_SW_DIFF", "T2M"] as const;
const FILL_VALUE = -999;
const RETRY_DELAY_MS = 2000;
const TIMEOUT_MS = 20_000;

/** The last five full years. NASA POWER refuses JSON requests much longer than this. */
export function sunYears(now: Date = new Date()): { start: number; end: number } {
  const end = now.getUTCFullYear() - 1;
  return { start: end - 4, end };
}

const seriesSchema = z.record(z.string(), z.number());

const responseSchema = z.object({
  header: z.object({
    api: z.object({ version: z.string(), name: z.string() }),
    time_standard: z.string(),
  }),
  properties: z.object({
    parameter: z.object({
      ALLSKY_SFC_SW_DWN: seriesSchema,
      ALLSKY_SFC_SW_DNI: seriesSchema,
      ALLSKY_SFC_SW_DIFF: seriesSchema,
      T2M: seriesSchema,
    }),
  }),
});

export interface SunData {
  source: { name: string; version: string; accessed: string; years: { start: number; end: number } };
  geometry: PanelGeometry;
  months: MonthDays[];
}

export type SunResult =
  | { kind: "ok"; data: SunData }
  | { kind: "unavailable"; reason: "rate-limited" | "overloaded" | "bad-response" | "network" };

/** "2023120106" is the hour starting 06:00 UTC on 1 Dec 2023. */
function parseStamp(stamp: string): Date | null {
  const match = /^(\d{4})(\d{2})(\d{2})(\d{2})$/.exec(stamp);
  if (!match) return null;
  const [, y, m, d, h] = match;
  return new Date(Date.UTC(Number(y), Number(m) - 1, Number(d), Number(h)));
}

export function toHourlyWeather(parameter: z.infer<typeof responseSchema>["properties"]["parameter"]): HourlyWeather[] {
  const rows: HourlyWeather[] = [];
  for (const [stamp, ghi] of Object.entries(parameter.ALLSKY_SFC_SW_DWN)) {
    const time = parseStamp(stamp);
    const dni = parameter.ALLSKY_SFC_SW_DNI[stamp];
    const dhi = parameter.ALLSKY_SFC_SW_DIFF[stamp];
    const airTemperature = parameter.T2M[stamp];
    if (!time || dni === undefined || dhi === undefined || airTemperature === undefined) continue;
    if ([ghi, dni, dhi, airTemperature].includes(FILL_VALUE)) continue;
    rows.push({ time, irradiance: { ghi, dni, dhi }, airTemperature });
  }
  return rows;
}

async function fetchOnce(url: string): Promise<Response | "network"> {
  try {
    return await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  } catch {
    return "network";
  }
}

export async function fetchSun(geometry: PanelGeometry, now: Date = new Date()): Promise<SunResult> {
  const years = sunYears(now);
  const params = new URLSearchParams({
    parameters: PARAMETERS.join(","),
    community: "RE",
    latitude: geometry.latitude.toFixed(1),
    longitude: geometry.longitude.toFixed(1),
    start: `${years.start}0101`,
    end: `${years.end}1231`,
    format: "JSON",
    "time-standard": "UTC",
  });
  const url = `${BASE_URL}?${params.toString()}`;

  let response = await fetchOnce(url);
  if (response !== "network" && (response.status === 429 || response.status >= 500)) {
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    response = await fetchOnce(url);
  }
  if (response === "network") return { kind: "unavailable", reason: "network" };
  if (response.status === 429) return { kind: "unavailable", reason: "rate-limited" };
  if (!response.ok) return { kind: "unavailable", reason: response.status >= 500 ? "overloaded" : "bad-response" };

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { kind: "unavailable", reason: "bad-response" };
  }
  const parsed = responseSchema.safeParse(body);
  if (!parsed.success || parsed.data.header.time_standard !== "UTC") return { kind: "unavailable", reason: "bad-response" };

  const months = typicalAndPoorDays(toHourlyWeather(parsed.data.properties.parameter), geometry);
  if (months.length === 0) return { kind: "unavailable", reason: "bad-response" };

  return {
    kind: "ok",
    data: {
      source: { name: parsed.data.header.api.name, version: parsed.data.header.api.version, accessed: now.toISOString().slice(0, 10), years },
      geometry,
      months,
    },
  };
}

import { z } from "zod";
import checks from "@/data/evidence/checks.json";
import reading from "@/data/evidence/reading.json";

const checksSchema = z.object({
  commit: z.string(),
  generated: z.string(),
  primarySource: z.object({
    source: z.object({ maker: z.string(), document: z.string(), url: z.url() }),
    rows: z.array(z.object({ currentAmps: z.number(), publishedMinutes: z.number(), engineMinutes: z.number(), error: z.number() })),
  }),
  sunPosition: z.object({
    source: z.object({ document: z.string(), url: z.url() }),
    rows: z.array(
      z.object({ name: z.enum(["zenith", "azimuth", "incidence", "declination", "equationOfTime"]), published: z.number(), engine: z.number() }),
    ),
  }),
});
export type Checks = z.infer<typeof checksSchema>;

const readingSetSchema = z.object({
  items: z.number().int(),
  perfect: z.number().int(),
  fieldsPrinted: z.number().int(),
  fieldsExact: z.number().int(),
  invented: z.number().int(),
  medianMs: z.number().nullable(),
  model: z.string().nullable(),
  misses: z.array(z.object({ item: z.string(), field: z.string(), printed: z.string(), read: z.string().nullable(), crop: z.string().nullable() })),
  /** Where each public listing came from, for the quote set. */
  sources: z.array(z.object({ item: z.string(), url: z.url(), accessed: z.string() })).optional(),
});
export type ReadingSet = z.infer<typeof readingSetSchema>;

const readingSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("pending") }),
  z.object({
    status: z.literal("done"),
    commit: z.string(),
    generated: z.string(),
    site: z.url(),
    labels: readingSetSchema.optional(),
    quotes: readingSetSchema.optional(),
  }),
]);
export type ReadingEvidence = z.infer<typeof readingSchema>;

/** Parsed at build time, so a malformed evidence file fails the build instead of showing wrong numbers. */
export const CHECKS: Checks = checksSchema.parse(checks);
export const READING: ReadingEvidence = readingSchema.parse(reading);

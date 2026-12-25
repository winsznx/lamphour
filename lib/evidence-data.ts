import { z } from "zod";
import checks from "@/data/evidence/checks.json";
import measuredRun from "@/data/evidence/measured-run.json";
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

const readingSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("pending") }),
  z.object({
    status: z.literal("done"),
    commit: z.string(),
    photos: z.number().int(),
    source: z.string(),
    method: z.string(),
    model: z.string(),
    fieldsPrinted: z.number().int(),
    fieldsExact: z.number().int(),
    invented: z.number().int(),
    misses: z.array(z.object({ photo: z.string(), field: z.string(), printed: z.string(), read: z.string().nullable(), crop: z.string().nullable() })),
  }),
]);
export type ReadingEvidence = z.infer<typeof readingSchema>;

const measuredRunSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("pending") }),
  z.object({
    status: z.literal("done"),
    commit: z.string(),
    predictionCommit: z.string(),
    system: z.string(),
    load: z.string(),
    predicted: z.object({ early: z.number(), likely: z.number(), late: z.number() }),
    measuredMinutes: z.number(),
  }),
]);
export type MeasuredRunEvidence = z.infer<typeof measuredRunSchema>;

/** Parsed at build time, so a malformed evidence file fails the build instead of showing wrong numbers. */
export const CHECKS: Checks = checksSchema.parse(checks);
export const READING: ReadingEvidence = readingSchema.parse(reading);
export const MEASURED_RUN: MeasuredRunEvidence = measuredRunSchema.parse(measuredRun);

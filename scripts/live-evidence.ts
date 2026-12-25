import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { upload } from "@vercel/blob/client";
import sharp from "sharp";
import { z } from "zod";
import { MAX_QUOTE_PDF_BYTES, QUOTE_UPLOAD_PREFIX } from "../lib/blob";
import { addScores, labelTruthSchema, median, quoteTruthSchema, scoreLabel, scoreQuote, type Miss, type Total } from "../lib/reading-score";
import { labelResultSchema, quoteResultSchema, type LabelResult, type QuoteRequest, type QuoteResult } from "../lib/schemas";
import { PHOTO_PATTERN, preparePhoto } from "./photo";

/** Same threshold the browser uses before it switches a PDF to a Blob upload. */
const DIRECT_PDF_BYTES = 3 * 1024 * 1024;
export const RECORDED = "data/evidence/recorded";
const CROPS = "public/evidence/crops";

const labelTruthFile = z.record(z.string(), labelTruthSchema);
const quoteTruthFile = z.record(
  z.string(),
  quoteTruthSchema.extend({ url: z.url(), accessed: z.string(), format: z.enum(["image", "pdf", "text"]) }),
);

export const recordedLabelSchema = z.object({ photo: z.string(), width: z.number(), height: z.number(), ms: z.number(), result: labelResultSchema });
export const recordedQuoteSchema = z.object({ file: z.string(), ms: z.number(), result: quoteResultSchema });

export interface SetSummary extends Total {
  items: number;
  medianMs: number | null;
  model: string | null;
}

async function postJson(url: string, body: unknown): Promise<unknown> {
  const response = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (response.status === 429) throw new Error(`${url} said 429. Stopping instead of retrying past the rate limit.`);
  return response.json();
}

function modelOf(results: readonly (LabelResult | QuoteResult)[]): string | null {
  const models = new Set(results.flatMap((r) => ("model" in r ? [r.model] : [])));
  if (models.size > 1) throw new Error(`more than one model answered: ${[...models].join(", ")}`);
  return [...models][0] ?? null;
}

/** Cuts the region a missed value was read from, so the evidence page shows it beside the miss. */
async function cropFor(miss: Miss, photoPath: string, size: { width: number; height: number }): Promise<string | null> {
  if (miss.source?.kind !== "image" || !miss.source.box) return null;
  const [left, top, right, bottom] = miss.source.box;
  const pad = 12;
  const x = Math.max(0, Math.floor(left - pad));
  const y = Math.max(0, Math.floor(top - pad));
  const width = Math.min(size.width, Math.ceil(right + pad)) - x;
  const height = Math.min(size.height, Math.ceil(bottom + pad)) - y;
  if (width <= 0 || height <= 0) return null;
  const prepared = await preparePhoto(photoPath);
  const name = `${miss.item.replace(/\.[^.]+$/, "")}-${miss.field}.jpg`;
  await mkdir(CROPS, { recursive: true });
  await sharp(prepared.buffer).extract({ left: x, top: y, width, height }).jpeg({ quality: 88 }).toFile(join(CROPS, name));
  return `/evidence/crops/${name}`;
}

/** Reads every label photo listed in truth.json on the live site, one after another, and scores it. */
export async function readLabelsLive(site: string, folder: string): Promise<{ summary: SetSummary; crops: Map<string, string> }> {
  const truth = labelTruthFile.parse(JSON.parse(await readFile(join(folder, "truth.json"), "utf8")));
  const photos = (await readdir(folder)).filter((f) => PHOTO_PATTERN.test(f)).sort();
  const untruthed = photos.filter((p) => !(p in truth));
  if (untruthed.length > 0) throw new Error(`truth.json has no entry for: ${untruthed.join(", ")}`);
  const missingPhotos = Object.keys(truth).filter((p) => !photos.includes(p));
  if (missingPhotos.length > 0) throw new Error(`truth.json lists photos that aren't in the folder: ${missingPhotos.join(", ")}`);
  if (photos.some((p) => /\.heic$/i.test(p))) throw new Error("Convert HEIC photos to JPEG first, as a phone browser does: sips -s format jpeg in.heic --out out.jpg");

  await mkdir(join(RECORDED, "labels"), { recursive: true });
  const scores = [];
  const results: LabelResult[] = [];
  const timings: number[] = [];
  const crops = new Map<string, string>();
  for (const photo of photos) {
    const entry = truth[photo];
    if (!entry) continue;
    const image = await preparePhoto(join(folder, photo));
    const started = performance.now();
    const json = await postJson(`${site}/api/read/label`, { photoId: photo, mediaType: "image/jpeg", data: image.data, width: image.width, height: image.height });
    const ms = Math.round(performance.now() - started);
    const result = labelResultSchema.parse(json);
    results.push(result);
    timings.push(ms);
    await writeFile(join(RECORDED, "labels", `${photo}.json`), JSON.stringify({ photo, width: image.width, height: image.height, ms, result }, null, 2) + "\n");
    const score = scoreLabel(photo, entry, result.kind === "label" ? result.label : null);
    for (const miss of score.misses) {
      const crop = await cropFor(miss, join(folder, photo), image);
      if (crop) crops.set(`${miss.item}/${miss.field}`, crop);
    }
    scores.push(score);
    console.log(`${photo}: ${result.kind} in ${ms} ms, ${score.exact}/${score.printed} exact, ${score.invented} invented`);
  }
  return { summary: { ...addScores(scores), items: photos.length, medianMs: median(timings), model: modelOf(results) }, crops };
}

async function quoteRequest(site: string, path: string): Promise<QuoteRequest> {
  const ext = extname(path).toLowerCase();
  if (PHOTO_PATTERN.test(path)) {
    const image = await preparePhoto(path);
    return { kind: "image", photoId: path.split("/").pop() ?? "quote", mediaType: "image/jpeg", data: image.data, width: image.width, height: image.height };
  }
  if (ext === ".txt") return { kind: "text", text: await readFile(path, "utf8") };
  if (ext !== ".pdf") throw new Error(`${path} isn't a photo, PDF or .txt`);
  const size = (await stat(path)).size;
  if (size > MAX_QUOTE_PDF_BYTES) throw new Error(`${path} is over the PDF limit`);
  if (size <= DIRECT_PDF_BYTES) return { kind: "pdf", data: (await readFile(path)).toString("base64") };
  const blob = await upload(`${QUOTE_UPLOAD_PREFIX}quote.pdf`, new Blob([await readFile(path)], { type: "application/pdf" }), {
    access: "private",
    handleUploadUrl: `${site}/api/blob/token`,
    contentType: "application/pdf",
  });
  return { kind: "blob", url: blob.url };
}

/**
 * Reads every listing in truth.json on the live site. Each is read `rounds` times so the timing median has
 * enough reads; only the first read of each is scored.
 */
export async function readQuotesLive(site: string, folder: string, rounds: number): Promise<SetSummary> {
  const truth = quoteTruthFile.parse(JSON.parse(await readFile(join(folder, "truth.json"), "utf8")));
  await mkdir(join(RECORDED, "quotes"), { recursive: true });
  const scores = [];
  const results: QuoteResult[] = [];
  const timings: number[] = [];
  for (let round = 0; round < rounds; round++) {
    for (const [file, entry] of Object.entries(truth)) {
      const request = await quoteRequest(site, join(folder, file));
      const started = performance.now();
      const json = await postJson(`${site}/api/read/quote`, request);
      const ms = Math.round(performance.now() - started);
      const result = quoteResultSchema.parse(json);
      timings.push(ms);
      results.push(result);
      if (round > 0) {
        console.log(`${file} again: ${result.kind} in ${ms} ms`);
        continue;
      }
      await writeFile(join(RECORDED, "quotes", `${file}.json`), JSON.stringify({ file, ms, result }, null, 2) + "\n");
      const score = scoreQuote(file, quoteTruthSchema.parse(entry), result.kind === "quote" ? result.quote : null);
      scores.push(score);
      console.log(`${file}: ${result.kind} in ${ms} ms, ${score.exact}/${score.printed} exact, ${score.invented} invented`);
    }
  }
  return { ...addScores(scores), items: Object.keys(truth).length, medianMs: median(timings), model: modelOf(results) };
}

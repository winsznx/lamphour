import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { readLabel } from "../lib/reader";
import { MODELS, type ModelId } from "../lib/models";
import { labelTruthSchema, scoreLabel, type Miss } from "../lib/reading-score";
import { PHOTO_PATTERN, preparePhoto } from "./photo";

/**
 * Reads every label photo in a folder on each model and scores it against truth.json, written by hand
 * before the model sees a photo.
 *
 *   pnpm tsx scripts/read-labels.ts <folder> [--models full,mini] [--out results.json]
 *
 * This compares models locally. The published numbers come from `pnpm evidence --labels`, which reads on the live site.
 */

const truthSchema = z.record(z.string(), labelTruthSchema);

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const folder = process.argv[2];
if (!folder) {
  console.error("Usage: pnpm tsx scripts/read-labels.ts <folder> [--models full,mini] [--out file]");
  process.exit(1);
}
const truth = truthSchema.parse(JSON.parse(await readFile(join(folder, "truth.json"), "utf8")));
const photos = (await readdir(folder)).filter((f) => PHOTO_PATTERN.test(f)).sort();
const missingTruth = photos.filter((p) => !(p in truth));
if (missingTruth.length > 0) {
  console.error(`truth.json has no entry for: ${missingTruth.join(", ")}`);
  process.exit(1);
}
function isModelKey(key: string): key is keyof typeof MODELS {
  return key in MODELS;
}
const models: ModelId[] = (arg("--models") ?? "full,mini").split(",").map((k) => {
  if (!isModelKey(k)) throw new Error(`unknown model ${k}, use full or mini`);
  return MODELS[k];
});

interface ModelResult {
  photos: number;
  perfectPhotos: number;
  printed: number;
  exact: number;
  invented: number;
  medianMs: number;
  misses: Miss[];
  reads: Record<string, unknown>;
}
const results = new Map<ModelId, ModelResult>();
for (const model of models) {
  let printed = 0;
  let exact = 0;
  let invented = 0;
  let perfectPhotos = 0;
  const misses: Miss[] = [];
  const reads: Record<string, unknown> = {};
  const timings: number[] = [];
  for (const photo of photos) {
    const image = await preparePhoto(join(folder, photo));
    const started = Date.now();
    const result = await readLabel({ photoId: photo, mediaType: "image/jpeg", data: image.data, width: image.width, height: image.height }, { model, unsureModel: null });
    timings.push(Date.now() - started);
    const entry = truth[photo];
    if (!entry) continue;
    const read = result.kind === "label" ? result.label : null;
    const s = scoreLabel(photo, entry, read);
    printed += s.printed;
    exact += s.exact;
    invented += s.invented;
    if (s.misses.length === 0) perfectPhotos++;
    misses.push(...s.misses);
    reads[photo] = { result, size: { width: image.width, height: image.height } };
    console.log(`${model} ${photo}: ${result.kind}, ${s.exact}/${s.printed} exact, ${s.invented} invented`);
  }
  timings.sort((a, b) => a - b);
  const median = timings[Math.floor(timings.length / 2)] ?? 0;
  results.set(model, { photos: photos.length, perfectPhotos, printed, exact, invented, medianMs: median, misses, reads });
  console.log(`${model}: ${perfectPhotos}/${photos.length} photos perfect, ${exact}/${printed} fields exact, ${invented} invented, median ${median} ms`);
}

const out = arg("--out");
if (out) await writeFile(out, JSON.stringify(Object.fromEntries(results), null, 2) + "\n");

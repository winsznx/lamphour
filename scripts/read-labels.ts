import { execFileSync } from "node:child_process";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { readLabel } from "../lib/claude";
import { MODELS, type ModelId } from "../lib/models";
import { LABEL_NUMBER_FIELDS, type LabelRead } from "../lib/schemas";
import { PHOTO_PATTERN, preparePhoto } from "./photo";

/**
 * Reads every label photo in a folder on each model and scores it against truth.json, written by hand
 * before the model sees a photo.
 *
 *   pnpm tsx scripts/read-labels.ts <folder> [--models opus,sonnet,haiku] [--out results.json]
 *   pnpm tsx scripts/read-labels.ts <folder> --models haiku --evidence   writes data/evidence/reading.json
 */

const truthSchema = z.record(
  z.string(),
  z.object({
    watts: z.number().nullable(),
    volts: z.number().nullable(),
    amps: z.number().nullable(),
    hertz: z.number().nullable(),
    powerFactor: z.number().nullable(),
    isInverterCompressor: z.boolean().nullable(),
  }),
);
type Truth = z.infer<typeof truthSchema>[string];
const FIELDS = [...LABEL_NUMBER_FIELDS, "isInverterCompressor"] as const;
type Field = (typeof FIELDS)[number];

interface Miss {
  photo: string;
  field: Field;
  printed: string;
  read: string | null;
  box: [number, number, number, number] | null;
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function same(a: number | boolean, b: number | boolean): boolean {
  return typeof a === "number" && typeof b === "number" ? Math.abs(a - b) < 1e-9 : a === b;
}

function score(photo: string, truth: Truth, read: LabelRead | null): { printed: number; exact: number; invented: number; misses: Miss[] } {
  let printed = 0;
  let exact = 0;
  let invented = 0;
  const misses: Miss[] = [];
  for (const field of FIELDS) {
    const expected = truth[field];
    const got = read?.[field] ?? null;
    const box = got && got.source.kind === "image" ? got.source.box : null;
    if (expected === null) {
      if (got !== null) {
        invented++;
        misses.push({ photo, field, printed: "not printed", read: String(got.value), box });
      }
      continue;
    }
    printed++;
    if (got !== null && same(got.value, expected)) exact++;
    else misses.push({ photo, field, printed: String(expected), read: got ? String(got.value) : null, box });
  }
  return { printed, exact, invented, misses };
}

const folder = process.argv[2];
if (!folder) {
  console.error("Usage: pnpm tsx scripts/read-labels.ts <folder> [--models opus,sonnet,haiku] [--out file] [--evidence]");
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
const models: ModelId[] = (arg("--models") ?? "opus,sonnet,haiku").split(",").map((k) => {
  if (!isModelKey(k)) throw new Error(`unknown model ${k}, use opus, sonnet or haiku`);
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
    const s = score(photo, entry, read);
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

if (process.argv.includes("--evidence")) {
  const model = models[0];
  const r = model ? results.get(model) : undefined;
  if (!model || !r) throw new Error("no model result");
  const commit = execFileSync("git", ["rev-parse", "--short", "HEAD"], { encoding: "utf8" }).trim();
  const evidence = {
    status: "done",
    commit,
    photos: r.photos,
    source: arg("--source") ?? "Phone photos of appliance rating labels in Lagos homes",
    method: "Each photo resized as the site does, read once on the model below, and compared field by field with values written by hand before any photo was read.",
    model,
    fieldsPrinted: r.printed,
    fieldsExact: r.exact,
    invented: r.invented,
    misses: r.misses.map((m) => ({ photo: m.photo, field: m.field, printed: m.printed, read: m.read, crop: null })),
  };
  await writeFile("data/evidence/reading.json", JSON.stringify(evidence, null, 2) + "\n");
  console.log(`Wrote data/evidence/reading.json for ${model} at commit ${commit}`);
}

import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { z } from "zod";
import { preparePhoto } from "./photo";

/**
 * Builds a contact sheet of every crop the model gave, so a person can check that each crop shows its
 * printed value.
 *
 *   pnpm tsx scripts/check-crops.ts <photo folder> <results.json from read-labels> <model id> <out.html>
 */

const boxSchema = z.tuple([z.number(), z.number(), z.number(), z.number()]);
const readSchema = z.object({ value: z.union([z.number(), z.boolean()]), source: z.object({ kind: z.string(), box: boxSchema.nullable().optional(), printed: z.string() }) }).nullable();
const resultsSchema = z.record(
  z.string(),
  z.object({
    reads: z.record(
      z.string(),
      z.object({
        result: z.object({ kind: z.string(), label: z.record(z.string(), z.unknown()).optional() }),
      }),
    ),
  }),
);

const [folder, resultsPath, model, out] = process.argv.slice(2);
if (!folder || !resultsPath || !model || !out) {
  console.error("Usage: pnpm tsx scripts/check-crops.ts <photo folder> <results.json> <model id> <out.html>");
  process.exit(1);
}
const results = resultsSchema.parse(JSON.parse(await readFile(resultsPath, "utf8")));
const reads = results[model]?.reads;
if (!reads) throw new Error(`no results for ${model}`);

const escape = (text: string): string => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const rows: string[] = [];
let crops = 0;
for (const [photo, entry] of Object.entries(reads)) {
  const label = entry.result.label;
  if (!label) continue;
  const image = await preparePhoto(join(folder, photo));
  for (const field of ["watts", "volts", "amps", "hertz", "powerFactor", "isInverterCompressor"]) {
    const read = readSchema.safeParse(label[field]);
    if (!read.success || !read.data) continue;
    const box = read.data.source.box ?? null;
    let cell = "no box";
    if (box) {
      const pad = 0.15;
      const w = box[2] - box[0];
      const h = box[3] - box[1];
      const left = Math.max(0, Math.round(box[0] - w * pad));
      const top = Math.max(0, Math.round(box[1] - h * pad));
      const width = Math.max(1, Math.min(image.width - left, Math.round(w * (1 + 2 * pad))));
      const height = Math.max(1, Math.min(image.height - top, Math.round(h * (1 + 2 * pad))));
      const crop = await sharp(image.buffer).extract({ left, top, width, height }).jpeg({ quality: 85 }).toBuffer();
      cell = `<img src="data:image/jpeg;base64,${crop.toString("base64")}" alt="">`;
      crops++;
    }
    rows.push(`<tr><td>${escape(photo)}</td><td>${field}</td><td>${escape(String(read.data.value))}</td><td>${escape(read.data.source.printed)}</td><td>${cell}</td><td><input type="checkbox"></td></tr>`);
  }
}

await writeFile(
  out,
  `<!doctype html><meta charset="utf-8"><title>Crop check, ${escape(model)}</title>
<style>body{font:15px system-ui;margin:24px}td{border-top:1px solid #ccc;padding:6px 10px;vertical-align:middle}img{max-height:90px;max-width:320px}</style>
<h1>Crop check, ${escape(model)}</h1><p>Tick each crop that shows its printed value. Pass: at least nine in every ten.</p>
<table><tr><th>Photo</th><th>Field</th><th>Value</th><th>As printed</th><th>Crop</th><th>Shows it</th></tr>${rows.join("\n")}</table>`,
);
console.log(`Wrote ${crops} crops for ${rows.length} fields to ${out}`);

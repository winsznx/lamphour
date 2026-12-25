import { readdir, readFile, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { readQuote, type QuoteInput } from "../lib/claude";
import { MODELS } from "../lib/models";
import { PHOTO_PATTERN, preparePhoto } from "./photo";

/**
 * Reads every quote in a folder: photos and screenshots, PDFs, and pasted messages saved as .txt.
 *
 *   pnpm tsx scripts/read-quotes.ts <folder> <out.json>
 */

const [folder, out] = process.argv.slice(2);
if (!folder || !out) {
  console.error("Usage: pnpm tsx scripts/read-quotes.ts <folder> <out.json>");
  process.exit(1);
}

const results: Record<string, unknown> = {};
for (const file of (await readdir(folder)).sort()) {
  const path = join(folder, file);
  const ext = extname(file).toLowerCase();
  let input: QuoteInput;
  if (PHOTO_PATTERN.test(file)) {
    const image = await preparePhoto(path);
    input = { kind: "image", photoId: file, mediaType: "image/jpeg", data: image.data, width: image.width, height: image.height };
  } else if (ext === ".pdf") {
    input = { kind: "pdf", data: (await readFile(path)).toString("base64") };
  } else if (ext === ".txt") {
    input = { kind: "text", text: await readFile(path, "utf8") };
  } else continue;
  const started = Date.now();
  const result = await readQuote(input, MODELS.opus);
  results[file] = { ms: Date.now() - started, result };
  console.log(`${file}: ${result.kind} in ${Date.now() - started} ms`);
}
await writeFile(out, JSON.stringify(results, null, 2) + "\n");
console.log(`Wrote ${out}`);

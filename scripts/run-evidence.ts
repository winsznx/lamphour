import { execFileSync } from "node:child_process";
import { copyFile, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { primarySourceCheck, sunPositionCheck } from "../engine/evidence";
import { readLabelsLive, readQuotesLive, type SetSummary } from "./live-evidence";

/**
 *   pnpm evidence                                   reruns the T-105 and sun position checks
 *   pnpm evidence --labels <folder> --quotes <folder> [--site <url>] [--quote-rounds 4]
 *                                                   also reads every label and listing on the live site
 *
 * Each folder holds a truth.json written by hand before any read.
 */

const CHECKS_OUT = "data/evidence/checks.json";
const READING_OUT = "data/evidence/reading.json";
const LIVE_SITE = "https://lamphour-ivory.vercel.app";

function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const dirty = git("status", "--porcelain", "--", ".", ":(exclude)data/evidence", ":(exclude)public/evidence")
  .split("\n")
  .filter(Boolean);
if (dirty.length > 0 && !process.argv.includes("--allow-dirty")) {
  console.error("Commit or stash these first, so the numbers match a commit:\n" + dirty.join("\n"));
  process.exit(1);
}

const commit = git("rev-parse", "--short", "HEAD");
const generated = new Date().toISOString().slice(0, 10);
const primary = primarySourceCheck();
const sun = sunPositionCheck();
await writeFile(CHECKS_OUT, JSON.stringify({ commit, generated, primarySource: primary, sunPosition: sun }, null, 2) + "\n");
for (const row of primary.rows) {
  console.log(`T-105 at ${row.currentAmps} A: published ${row.publishedMinutes} min, engine ${row.engineMinutes} min (${(row.error * 100).toFixed(1)}%)`);
}
for (const row of sun.rows) console.log(`SPA ${row.name}: published ${row.published}, engine ${row.engine.toFixed(5)}`);
console.log(`Wrote ${CHECKS_OUT} at commit ${commit}`);

const labels = arg("--labels");
const quotes = arg("--quotes");
if (labels || quotes) {
  const site = arg("--site") ?? LIVE_SITE;
  const deployed = (await (await fetch(`${site}/api/version`)).json()) as { commit?: string | null };
  if (deployed.commit !== commit && !process.argv.includes("--allow-other-commit")) {
    console.error(`${site} runs ${deployed.commit ?? "an unknown commit"}, not ${commit}. Deploy this commit first.`);
    process.exit(1);
  }
  const previous: Record<string, unknown> = JSON.parse(await readFile(READING_OUT, "utf8"));
  const set = (summary: SetSummary, crops: Map<string, string> = new Map()) => ({
    items: summary.items,
    perfect: summary.perfect,
    fieldsPrinted: summary.printed,
    fieldsExact: summary.exact,
    invented: summary.invented,
    medianMs: summary.medianMs,
    model: summary.model,
    misses: summary.misses.map((m) => ({ item: m.item, field: m.field, printed: m.printed, read: m.read, crop: crops.get(`${m.item}/${m.field}`) ?? null })),
  });
  const reading = { ...previous, status: "done", commit, generated, site };
  if (labels) {
    const { summary, crops } = await readLabelsLive(site, labels);
    await copyFile(join(labels, "truth.json"), "data/evidence/labels-truth.json");
    Object.assign(reading, { labels: set(summary, crops) });
    console.log(`Labels: ${summary.perfect}/${summary.items} perfect, ${summary.exact}/${summary.printed} exact, ${summary.invented} invented, median ${summary.medianMs} ms on ${summary.model}`);
  }
  if (quotes) {
    const summary = await readQuotesLive(site, quotes, Number(arg("--quote-rounds") ?? 1));
    await copyFile(join(quotes, "truth.json"), "data/evidence/quotes-truth.json");
    const truth: Record<string, { url: string; accessed: string }> = JSON.parse(await readFile(join(quotes, "truth.json"), "utf8"));
    Object.assign(reading, { quotes: { ...set(summary), sources: Object.entries(truth).map(([item, t]) => ({ item, url: t.url, accessed: t.accessed })) } });
    console.log(`Quotes: ${summary.perfect}/${summary.items} perfect, ${summary.exact}/${summary.printed} exact, ${summary.invented} invented, median ${summary.medianMs} ms on ${summary.model}`);
  }
  await writeFile(READING_OUT, JSON.stringify(reading, null, 2) + "\n");
  console.log(`Wrote ${READING_OUT} from ${site} at commit ${commit}`);
}

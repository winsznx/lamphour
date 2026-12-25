import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { primarySourceCheck, sunPositionCheck } from "../engine/evidence";

const OUT = "data/evidence/checks.json";

function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

const dirty = git("status", "--porcelain", "--", ".", ":(exclude)data/evidence")
  .split("\n")
  .filter(Boolean);
if (dirty.length > 0 && !process.argv.includes("--allow-dirty")) {
  console.error("Commit or stash these first, so the numbers match a commit:\n" + dirty.join("\n"));
  process.exit(1);
}

const commit = git("rev-parse", "--short", "HEAD");
const primary = primarySourceCheck();
const sun = sunPositionCheck();

writeFileSync(
  OUT,
  JSON.stringify({ commit, generated: new Date().toISOString().slice(0, 10), primarySource: primary, sunPosition: sun }, null, 2) + "\n",
);

for (const row of primary.rows) {
  console.log(`T-105 at ${row.currentAmps} A: published ${row.publishedMinutes} min, engine ${row.engineMinutes} min (${(row.error * 100).toFixed(1)}%)`);
}
for (const row of sun.rows) console.log(`SPA ${row.name}: published ${row.published}, engine ${row.engine.toFixed(5)}`);
console.log(`Wrote ${OUT} at commit ${commit}`);

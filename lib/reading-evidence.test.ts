import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { READING } from "./evidence-data";
import { addScores, labelTruthSchema, quoteTruthSchema, scoreLabel, scoreQuote } from "./reading-score";
import { labelResultSchema, quoteResultSchema } from "./schemas";

const RECORDED = "data/evidence/recorded";
const reading = READING.status === "done" ? READING : null;

function recorded<T>(kind: "labels" | "quotes", schema: z.ZodType<T>): T[] {
  const dir = join(RECORDED, kind);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => schema.parse(JSON.parse(readFileSync(join(dir, f), "utf8"))));
}

const recordedLabel = z.object({ photo: z.string(), result: labelResultSchema });
const recordedQuote = z.object({ file: z.string(), result: quoteResultSchema });

describe.runIf(reading?.labels)("the label set, replayed from the recorded live responses", () => {
  const truth = reading?.labels ? z.record(z.string(), labelTruthSchema).parse(JSON.parse(readFileSync("data/evidence/labels-truth.json", "utf8"))) : {};
  const reads = recorded("labels", recordedLabel);
  const scores = reads.map((r) => {
    const entry = truth[r.photo];
    if (!entry) throw new Error(`no truth for ${r.photo}`);
    return scoreLabel(r.photo, entry, r.result.kind === "label" ? r.result.label : null);
  });

  it("has a recorded response for every photo in the truth file", () => {
    expect(reads.map((r) => r.photo)).toEqual(Object.keys(truth).sort());
  });

  it("gives exactly the numbers published on /evidence", () => {
    const total = addScores(scores);
    const published = reading?.labels;
    expect({ printed: total.printed, exact: total.exact, invented: total.invented, perfect: total.perfect, misses: total.misses.length }).toEqual({
      printed: published?.fieldsPrinted,
      exact: published?.fieldsExact,
      invented: published?.invented,
      perfect: published?.perfect,
      misses: published?.misses.length,
    });
  });

  it("reads every printed field exactly on the first ten photos, the gate set, with nothing invented", () => {
    expect(scores.slice(0, 10).flatMap((s) => s.misses.map((m) => `${m.item} ${m.field}: printed ${m.printed}, read ${m.read ?? "nothing"}`))).toEqual([]);
  });
});

describe.runIf(reading?.quotes)("the quote set, replayed from the recorded live responses", () => {
  const truth = reading?.quotes ? z.record(z.string(), quoteTruthSchema).parse(JSON.parse(readFileSync("data/evidence/quotes-truth.json", "utf8"))) : {};
  const reads = recorded("quotes", recordedQuote);

  it("gives exactly the numbers published on /evidence", () => {
    const total = addScores(
      reads.map((r) => {
        const entry = truth[r.file];
        if (!entry) throw new Error(`no truth for ${r.file}`);
        return scoreQuote(r.file, entry, r.result.kind === "quote" ? r.result.quote : null);
      }),
    );
    expect({ printed: total.printed, exact: total.exact, invented: total.invented }).toEqual({
      printed: reading?.quotes?.fieldsPrinted,
      exact: reading?.quotes?.fieldsExact,
      invented: reading?.quotes?.invented,
    });
  });
});

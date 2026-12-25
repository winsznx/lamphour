"use client";

import { ClipboardPaste, FileText, ImagePlus, PencilLine, Trash2 } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { Button, Quiet } from "@/components/ui";
import { copy } from "@/content/copy";
import { CHEMISTRIES, type Chemistry, type SystemQuote } from "@/engine/types";
import { MAX_QUOTES, newId, toSystemQuote, type Audit, type AuditQuote, type QuoteOrigin, type ReadFailure } from "@/lib/audit";
import type { AuditChange } from "@/lib/audit-store";
import { number } from "@/lib/format";
import { failureText, keepPhoto, photoFailureReason, quotePdfRequest, readQuoteRequest } from "@/lib/read-client";
import type { QuoteRequest } from "@/lib/schemas";
import { savePhoto } from "@/lib/storage";

type Mode = "idle" | "paste" | "manual";
type ManualField = keyof typeof copy.audit.quote.fields;
const MANUAL_FIELDS: readonly ManualField[] = [
  "inverterVA",
  "batteryCount",
  "batteryVolts",
  "batteryAh",
  "panelCount",
  "panelWatts",
  "chargeControllerAmps",
  "totalPriceNaira",
];

function patch(onChange: AuditChange, id: string, change: Partial<AuditQuote>): void {
  onChange((a) => ({ ...a, quotes: a.quotes.map((q) => (q.id === id ? { ...q, ...change } : q)) }));
}

function newQuote(origin: QuoteOrigin, status: AuditQuote["status"]): AuditQuote {
  return { id: newId("quote"), origin, status, error: null, read: null, review: {}, manual: {}, answers: {} };
}

async function readInto(onChange: AuditChange, id: string, request: Promise<QuoteRequest | { kind: "error"; error: ReadFailure }>): Promise<void> {
  const ready = await request;
  if (ready.kind === "error") {
    patch(onChange, id, { status: ready.error === "offline" ? "offline" : "unreadable", error: ready.error });
    return;
  }
  const result = await readQuoteRequest(ready);
  if (result.kind === "quote") patch(onChange, id, { status: "read", read: result.quote });
  else if (result.kind === "not-a-quote") patch(onChange, id, { status: "not-a-quote" });
  else patch(onChange, id, { status: result.error === "offline" ? "offline" : "unreadable", error: result.error });
}

function summary(system: SystemQuote): string {
  const parts: string[] = [];
  if (system.inverterVA !== null) parts.push(copy.schedule.inverter(number(system.inverterVA)));
  if (system.batteryCount !== null && system.batteryVolts !== null && system.batteryAh !== null)
    parts.push(copy.schedule.batteries(number(system.batteryCount), number(system.batteryVolts), number(system.batteryAh)));
  if (system.panelCount !== null && system.panelWatts !== null) parts.push(copy.schedule.panels(number(system.panelCount), number(system.panelWatts)));
  return parts.join(", ");
}

function readSummary(quote: AuditQuote): string {
  const read = quote.read;
  if (!read) return "";
  const pick = (v: { value: number } | null): number | null => v?.value ?? null;
  return summary({ ...toSystemQuote(quote), inverterVA: pick(read.inverterVA), batteryCount: pick(read.batteryCount), batteryVolts: pick(read.batteryVolts), batteryAh: pick(read.batteryAh), panelCount: pick(read.panelCount), panelWatts: pick(read.panelWatts) });
}

function QuoteCard({ quote, index, active, onChange }: { quote: AuditQuote; index: number; active: boolean; onChange: AuditChange }): ReactNode {
  const text =
    quote.status === "reading"
      ? copy.audit.quote.reading
      : quote.status === "not-a-quote"
        ? copy.audit.quote.notAQuote
        : quote.status === "unreadable" || quote.status === "offline"
          ? quote.error && quote.error !== "model-unavailable"
            ? failureText(quote.error)
            : copy.audit.quote.unreadable
          : quote.status === "manual"
            ? `${copy.audit.quote.typed}. ${summary(toSystemQuote(quote))}`
            : readSummary(quote);
  const failed = quote.status === "not-a-quote" || quote.status === "unreadable" || quote.status === "offline";
  return (
    <li className="border-t border-hairline py-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-lg font-semibold">{copy.audit.quote.name(index + 1)}</p>
          <p className={failed ? "text-fail" : "text-quiet"}>{text}</p>
        </div>
        <button
          type="button"
          aria-label={copy.audit.quote.remove(index + 1)}
          onClick={() => onChange((a) => ({ ...a, quotes: a.quotes.filter((q) => q.id !== quote.id), activeQuoteId: a.activeQuoteId === quote.id ? null : a.activeQuoteId, plan: null }))}
          className="flex size-12 shrink-0 items-center justify-center rounded-sm text-quiet hover:text-ink"
        >
          <Trash2 size={18} aria-hidden />
        </button>
      </div>
      {!failed && quote.status !== "reading" ? (
        <Button
          variant={active ? "primary" : "secondary"}
          className="mt-3"
          aria-pressed={active}
          onClick={() => onChange((a) => ({ ...a, activeQuoteId: quote.id, plan: null }))}
        >
          {active ? copy.audit.quote.inUse : copy.audit.quote.use}
        </Button>
      ) : null}
    </li>
  );
}

function ManualForm({ onSave, onCancel }: { onSave: (manual: Partial<SystemQuote>) => void; onCancel: () => void }): ReactNode {
  const [values, setValues] = useState<Partial<Record<ManualField, string>>>({});
  const [chemistry, setChemistry] = useState<Chemistry | null>(null);
  const parsed: Partial<Record<ManualField, number>> = {};
  for (const f of MANUAL_FIELDS) {
    const n = Number((values[f] ?? "").replace(/,/g, ""));
    if (values[f] && Number.isFinite(n) && n > 0) parsed[f] = n;
  }
  const valid = parsed.inverterVA !== undefined && parsed.batteryCount !== undefined && parsed.batteryVolts !== undefined && parsed.batteryAh !== undefined;
  return (
    <form
      className="mt-4 grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onSave({ ...parsed, batteryChemistry: chemistry });
      }}
    >
      <p className="text-lg">{copy.audit.quote.formTitle}</p>
      {MANUAL_FIELDS.map((f) => (
        <label key={f} className="grid gap-1">
          <span className="text-sm text-quiet">{copy.audit.quote.fields[f]}</span>
          <input
            inputMode="decimal"
            value={values[f] ?? ""}
            onChange={(e) => setValues((v) => ({ ...v, [f]: e.target.value }))}
            className="min-h-12 rounded-sm border border-hairline bg-transparent px-3 text-lg tabular-nums"
          />
        </label>
      ))}
      <fieldset>
        <legend className="mb-1 text-sm text-quiet">{copy.fields.quote.batteryChemistry}</legend>
        <div className="flex flex-wrap gap-2">
          {CHEMISTRIES.map((c) => (
            <Button key={c} variant={chemistry === c ? "primary" : "secondary"} aria-pressed={chemistry === c} onClick={() => setChemistry(c)}>
              {copy.fields.chemistry[c]}
            </Button>
          ))}
          <Button variant={chemistry === null ? "primary" : "secondary"} aria-pressed={chemistry === null} onClick={() => setChemistry(null)}>
            {copy.audit.quote.chemistryUnknown}
          </Button>
        </div>
      </fieldset>
      <div className="flex gap-2">
        <Button type="submit" disabled={!valid}>
          {copy.audit.quote.save}
        </Button>
        <Button variant="quiet" onClick={onCancel}>
          {copy.audit.appliances.cancel}
        </Button>
      </div>
    </form>
  );
}

export function QuoteStep({ audit, onChange }: { audit: Audit; onChange: AuditChange }): ReactNode {
  const photoRef = useRef<HTMLInputElement>(null);
  const pdfRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<Mode>("idle");
  const [pasted, setPasted] = useState("");
  const full = audit.quotes.length >= MAX_QUOTES;

  const add = (quote: AuditQuote): void =>
    onChange((a) => ({ ...a, quotes: [...a.quotes, quote], activeQuoteId: a.activeQuoteId ?? quote.id, plan: null }));

  const addPhoto = (file: File | undefined): void => {
    if (!file || full) return;
    const photoId = newId("photo");
    const quote = newQuote({ kind: "image", photoId }, "reading");
    add(quote);
    const request = keepPhoto(file, photoId).then(
      (p): QuoteRequest => ({ kind: "image", photoId, mediaType: "image/jpeg", data: p.base64, width: p.width, height: p.height }),
      (error: unknown) => ({ kind: "error" as const, error: photoFailureReason(error) }),
    );
    void readInto(onChange, quote.id, request);
  };

  const addPdf = (file: File | undefined): void => {
    if (!file || full) return;
    const fileId = newId("pdf");
    savePhoto(fileId, { blob: file, width: 0, height: 0 }).catch((error: unknown) => console.warn("pdf not kept", error instanceof Error ? error.name : error));
    const quote = newQuote({ kind: "pdf", name: file.name, pages: null, fileId }, "reading");
    add(quote);
    void readInto(onChange, quote.id, quotePdfRequest(file));
  };

  const addText = (): void => {
    const text = pasted.trim();
    if (!text || full) return;
    const quote = newQuote({ kind: "text", text }, "reading");
    add(quote);
    setPasted("");
    setMode("idle");
    void readInto(onChange, quote.id, Promise.resolve({ kind: "text", text }));
  };

  return (
    <section>
      <h1 className="text-3xl font-semibold leading-tight">{copy.audit.quote.title}</h1>
      {full ? (
        <Quiet className="mt-6">{copy.audit.quote.limit}</Quiet>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => photoRef.current?.click()}>
            <ImagePlus size={18} aria-hidden />
            {copy.audit.quote.photo}
          </Button>
          <Button variant="secondary" onClick={() => pdfRef.current?.click()}>
            <FileText size={18} aria-hidden />
            {copy.audit.quote.pdf}
          </Button>
          <Button variant="secondary" onClick={() => setMode(mode === "paste" ? "idle" : "paste")} aria-expanded={mode === "paste"}>
            <ClipboardPaste size={18} aria-hidden />
            {copy.audit.quote.paste}
          </Button>
          <Button variant="secondary" onClick={() => setMode(mode === "manual" ? "idle" : "manual")} aria-expanded={mode === "manual"}>
            <PencilLine size={18} aria-hidden />
            {copy.audit.quote.none}
          </Button>
          <input
            ref={photoRef}
            type="file"
            accept="image/*"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => {
              addPhoto(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <input
            ref={pdfRef}
            type="file"
            accept="application/pdf"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => {
              addPdf(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>
      )}
      {mode === "paste" && !full ? (
        <div className="mt-4 grid gap-2">
          <textarea
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            placeholder={copy.audit.quote.pastePlaceholder}
            aria-label={copy.audit.quote.paste}
            rows={7}
            maxLength={20000}
            className="rounded-sm border border-hairline bg-transparent p-3 text-base"
          />
          <Button onClick={addText} disabled={pasted.trim() === ""}>
            {copy.audit.quote.pasteRead}
          </Button>
        </div>
      ) : null}
      {mode === "manual" && !full ? (
        <ManualForm
          onCancel={() => setMode("idle")}
          onSave={(manual) => {
            add({ ...newQuote({ kind: "manual" }, "manual"), manual });
            setMode("idle");
          }}
        />
      ) : null}
      {audit.quotes.length > 0 ? (
        <ul className="mt-8">
          {audit.quotes.map((q, i) => (
            <QuoteCard key={q.id} quote={q} index={i} active={(audit.activeQuoteId ?? audit.quotes[0]?.id) === q.id} onChange={onChange} />
          ))}
        </ul>
      ) : null}
    </section>
  );
}

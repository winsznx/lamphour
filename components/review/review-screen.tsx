"use client";

import { Check, Pencil } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { BottomBar, Button, ButtonLink, Card, Quiet } from "@/components/ui";
import { copy } from "@/content/copy";
import { APPLIANCE_POWER_FACTOR, valueFor } from "@/engine/assumptions";
import { applianceWatts, TYPICAL_WATTS } from "@/engine/load";
import { unknownKey, type RankedUnknown } from "@/engine/question";
import { CHEMISTRIES, type Chemistry } from "@/engine/types";
import { activeQuote, nightInput, reviewRows, toEngineAppliance, type Audit, type AuditAppliance, type AuditQuote, type FieldReview, type LabelField, type QuoteField, type ReviewValue } from "@/lib/audit";
import { naira, number, roundedClock, watts } from "@/lib/format";
import { applianceNames, inSentence } from "@/lib/names";
import { buildNightView } from "@/lib/night-view";
import { LABEL_NUMBER_FIELDS, QUOTE_NUMBER_FIELDS, type Box, type Read, type Source } from "@/lib/schemas";
import { PDF_RENDER_SCALE, usePdfPage } from "./pdf-page";
import { Crop, OutlinedPhoto, useStoredPhoto, type PhotoRef } from "./photo-crop";

type Change = (change: (audit: Audit) => Audit) => void;
type Field = LabelField | QuoteField;

interface ReviewScreenProps {
  audit: Audit;
  month: number;
  onChange: Change;
  readOnly?: boolean;
  /** Photos shipped with the sample flat, by photo id. Otherwise photos come from this device. */
  photos?: Readonly<Record<string, PhotoRef>>;
  nightHref: string;
}

const LABEL_FIELDS: readonly LabelField[] = [...LABEL_NUMBER_FIELDS, "isInverterCompressor"];
const QUOTE_FIELDS: readonly QuoteField[] = [...QUOTE_NUMBER_FIELDS, "batteryChemistry"];

const FIELD_NAMES: Record<Field, string> = { ...copy.fields.label, ...copy.fields.quote };

function fieldName(field: Field): string {
  return FIELD_NAMES[field];
}

function showValue(field: Field, value: ReviewValue): string {
  if (typeof value === "boolean") return value ? copy.review.yesNo.yes : copy.review.yesNo.no;
  if (typeof value === "string") return copy.fields.chemistry[value];
  if (field === "totalPriceNaira") return naira(value);
  return number(value);
}

/** A crop with the full photo or page behind it, outlined, a tap away. */
function CropToggle({ image, box, label }: { image: PhotoRef; box: Box; label: string }): ReactNode {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-2">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={copy.review.openPhoto} className="block min-h-12">
        <Crop photo={image} box={box} label={label} />
      </button>
      {open ? (
        <div className="mt-2">
          <OutlinedPhoto photo={image} box={box} label={label} />
        </div>
      ) : null}
    </div>
  );
}

function PdfSource({ fileId, page, box, printed }: { fileId: string; page: number; box: Box; printed: string }): ReactNode {
  const image = usePdfPage(fileId, page);
  const line = `${copy.review.page(page)}, ${copy.review.asPrinted(printed)}`;
  return (
    <>
      {image ? <CropToggle image={image} box={[box[0] * PDF_RENDER_SCALE, box[1] * PDF_RENDER_SCALE, box[2] * PDF_RENDER_SCALE, box[3] * PDF_RENDER_SCALE]} label={line} /> : null}
      <p className="mt-2 text-sm text-quiet">{line}</p>
    </>
  );
}

function SourceLine({ source, text, photo, pdfFileId }: { source: Source; text: string | null; photo: PhotoRef | null; pdfFileId: string | null }): ReactNode {
  if (source.kind === "text" && text) {
    const before = text.slice(Math.max(0, source.start - 28), source.start);
    const after = text.slice(source.end, source.end + 28);
    return (
      <p className="mt-2 text-sm text-quiet">
        {copy.review.textSource}: …{before}
        <mark className="rounded-sm bg-ink px-0.5 text-face">{text.slice(source.start, source.end)}</mark>
        {after}…
      </p>
    );
  }
  if (source.kind === "image" && photo && source.box) return <CropToggle image={photo} box={source.box} label={copy.review.asPrinted(source.printed)} />;
  if (source.kind === "pdf" && pdfFileId && source.box) return <PdfSource fileId={pdfFileId} page={source.page} box={source.box} printed={source.printed} />;
  return (
    <p className="mt-2 text-sm text-quiet">
      {source.kind === "pdf" ? `${copy.review.page(source.page)}, ` : ""}
      {copy.review.asPrinted(source.printed)}
    </p>
  );
}

function Editor({ field, initial, onSave, onCancel }: { field: Field; initial: ReviewValue; onSave: (v: ReviewValue) => void; onCancel: () => void }): ReactNode {
  const [draft, setDraft] = useState(typeof initial === "number" ? String(initial) : "");
  if (typeof initial === "boolean") {
    return (
      <div className="mt-3 flex gap-2">
        <Button variant="secondary" onClick={() => onSave(true)}>
          {copy.review.yesNo.yes}
        </Button>
        <Button variant="secondary" onClick={() => onSave(false)}>
          {copy.review.yesNo.no}
        </Button>
      </div>
    );
  }
  if (typeof initial === "string") {
    return (
      <div className="mt-3 flex flex-wrap gap-2">
        {CHEMISTRIES.map((c) => (
          <Button key={c} variant="secondary" onClick={() => onSave(c)}>
            {copy.fields.chemistry[c]}
          </Button>
        ))}
      </div>
    );
  }
  const parsed = Number(draft.replace(/,/g, ""));
  const valid = draft.trim() !== "" && Number.isFinite(parsed) && parsed >= 0;
  return (
    <form
      className="mt-3 flex flex-wrap gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onSave(parsed);
      }}
    >
      <input
        inputMode="decimal"
        aria-label={copy.review.newValue(fieldName(field))}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        className="min-h-12 w-32 rounded-sm border border-hairline bg-transparent px-3 text-lg tabular-nums"
        autoFocus
      />
      <Button type="submit" disabled={!valid}>
        {copy.review.save}
      </Button>
      <Button variant="quiet" onClick={onCancel}>
        {copy.review.cancel}
      </Button>
    </form>
  );
}

function FieldRow({ field, read, review, readOnly, text, photo, pdfFileId = null, onReview }: { field: Field; read: NonNullable<Read<ReviewValue>>; review: FieldReview | undefined; readOnly: boolean; text: string | null; photo: PhotoRef | null; pdfFileId?: string | null; onReview: (r: FieldReview) => void }): ReactNode {
  const [editing, setEditing] = useState(false);
  const value = review?.value ?? read.value;
  const unit = copy.fields.units[field];
  return (
    <li className="border-t border-hairline py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-quiet">{fieldName(field)}</p>
          <p className="text-3xl font-semibold tabular-nums">
            {showValue(field, value)}
            {unit ? <span className="ml-1 text-lg font-normal text-quiet">{unit}</span> : null}
          </p>
          {review?.status === "corrected" ? <p className="text-sm text-quiet">{copy.review.changed}</p> : null}
          {!review && read.confidence === "unsure" ? <p className="text-sm text-fail">{copy.review.unsure}</p> : null}
        </div>
        {readOnly ? null : (
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              aria-label={copy.review.confirmRow}
              aria-pressed={review?.status === "confirmed"}
              onClick={() => onReview({ status: "confirmed", value: read.value })}
              className={`flex size-12 items-center justify-center rounded-sm border ${review?.status === "confirmed" ? "border-ink bg-ink text-face" : "border-hairline"}`}
            >
              <Check size={20} aria-hidden />
            </button>
            <button
              type="button"
              aria-label={copy.review.correctRow}
              onClick={() => setEditing((v) => !v)}
              className={`flex size-12 items-center justify-center rounded-sm border ${review?.status === "corrected" ? "border-ink" : "border-hairline"}`}
            >
              <Pencil size={18} aria-hidden />
            </button>
          </div>
        )}
      </div>
      <SourceLine source={read.source} text={text} photo={photo} pdfFileId={pdfFileId} />
      {editing ? (
        <Editor
          field={field}
          initial={value}
          onCancel={() => setEditing(false)}
          onSave={(v) => {
            onReview(v === read.value ? { status: "confirmed", value: v } : { status: "corrected", value: v });
            setEditing(false);
          }}
        />
      ) : null}
    </li>
  );
}

function ApplianceGroup({ appliance, overrides, readOnly, photos, onChange }: { appliance: AuditAppliance; overrides: Audit["overrides"]; readOnly: boolean; photos: Readonly<Record<string, PhotoRef>> | undefined; onChange: Change }): ReactNode {
  const stored = useStoredPhoto(photos ? null : appliance.photoId);
  const read = appliance.read;
  const photoFor = (source: Source): PhotoRef | null => (source.kind === "image" ? (photos?.[source.photoId] ?? stored) : null);
  const setReview = (field: LabelField, review: FieldReview): void =>
    onChange((a) => ({ ...a, appliances: a.appliances.map((x) => (x.id === appliance.id ? { ...x, review: { ...x.review, [field]: review } } : x)) }));
  const present = read ? LABEL_FIELDS.filter((f) => read[f] !== null) : [];
  const missing = read ? LABEL_FIELDS.filter((f) => read[f] === null) : [];
  const volts = appliance.review.volts?.value;
  const amps = appliance.review.amps?.value;
  const engine = toEngineAppliance(appliance);
  const pf = engine.powerFactor ?? valueFor(APPLIANCE_POWER_FACTOR, "likely", overrides[APPLIANCE_POWER_FACTOR.id]);
  const derived =
    read && read.watts === null && typeof volts === "number" && typeof amps === "number"
      ? copy.review.derivedWattsWithPf(watts(applianceWatts(engine, "likely", overrides)), number(volts), number(amps), number(pf))
      : null;
  return (
    <section className="mb-8">
      <h2 className="text-xl font-semibold">{appliance.quantity > 1 ? `${appliance.name} x ${appliance.quantity}` : appliance.name}</h2>
      {appliance.typedWatts !== null ? <Quiet className="mt-1">{copy.review.typedWatts(watts(appliance.typedWatts))}</Quiet> : null}
      {!read && appliance.typedWatts === null ? <Quiet className="mt-1">{copy.review.typicalWatts(watts(TYPICAL_WATTS[appliance.type].likely))}</Quiet> : null}
      <ul>
        {present.map((field) => {
          const r = read?.[field];
          if (!r) return null;
          return <FieldRow key={field} field={field} read={r} review={appliance.review[field]} readOnly={readOnly} text={null} photo={photoFor(r.source)} onReview={(rv) => setReview(field, rv)} />;
        })}
      </ul>
      {derived ? <Quiet className="mt-2">{derived}</Quiet> : null}
      {missing.length > 0 ? (
        <p className="mt-3 text-sm text-quiet">
          {copy.review.notOnLabel}: {missing.map((f) => inSentence(fieldName(f))).join(", ")}
        </p>
      ) : null}
    </section>
  );
}

function QuoteGroup({ quote, index, readOnly, photos, onChange }: { quote: AuditQuote; index: number; readOnly: boolean; photos: Readonly<Record<string, PhotoRef>> | undefined; onChange: Change }): ReactNode {
  const stored = useStoredPhoto(!photos && quote.origin.kind === "image" ? quote.origin.photoId : null);
  const read = quote.read;
  if (!read) return null;
  const text = quote.origin.kind === "text" ? quote.origin.text : null;
  const photoFor = (source: Source): PhotoRef | null => (source.kind === "image" ? (photos?.[source.photoId] ?? stored) : null);
  const setReview = (field: QuoteField, review: FieldReview): void =>
    onChange((a) => ({ ...a, quotes: a.quotes.map((q) => (q.id === quote.id ? { ...q, review: { ...q.review, [field]: review } } : q)) }));
  const present = QUOTE_FIELDS.filter((f) => read[f] !== null);
  const missing = QUOTE_FIELDS.filter((f) => read[f] === null);
  return (
    <section className="mb-8">
      <h2 className="text-xl font-semibold">{copy.review.quoteHeading(index + 1)}</h2>
      <ul>
        {present.map((field) => {
          const r = read[field];
          if (!r) return null;
          return (
            <FieldRow
              key={field}
              field={field}
              read={r}
              review={quote.review[field]}
              readOnly={readOnly}
              text={text}
              photo={photoFor(r.source)}
              pdfFileId={quote.origin.kind === "pdf" ? (quote.origin.fileId ?? null) : null}
              onReview={(rv) => setReview(field, rv)}
            />
          );
        })}
      </ul>
      {missing.length > 0 ? (
        <p className="mt-3 text-sm text-quiet">
          {copy.review.notOnQuote}: {missing.map((f) => inSentence(fieldName(f))).join(", ")}
        </p>
      ) : null}
    </section>
  );
}

function QuestionCard({ question, audit, onChange }: { question: RankedUnknown; audit: Audit; onChange: Change }): ReactNode {
  const [draft, setDraft] = useState("");
  const unknown = question.unknown;
  const nameOf = applianceNames(audit);
  const dontKnow = (): void => onChange((a) => ({ ...a, dontKnow: [...a.dontKnow, unknownKey(unknown)] }));
  const spread = copy.review.question.spread(roundedClock(question.earliestMinute), roundedClock(question.latestMinute));
  const answerChemistry = (c: Chemistry): void =>
    onChange((a) => ({ ...a, quotes: a.quotes.map((q) => (q.id === activeQuote(a)?.id ? { ...q, answers: { ...q.answers, batteryChemistry: c } } : q)) }));
  const parsed = Number(draft);
  return (
    <Card>
      <p className="text-lg font-semibold">{copy.review.question.heading}</p>
      <p className="mt-2">
        {unknown.kind === "batteryChemistry" ? copy.review.question.prompts.batteryChemistry : copy.review.question.prompts.applianceWatts(nameOf(unknown.applianceId))}
      </p>
      <Quiet className="mt-2">{spread}</Quiet>
      <div className="mt-4 flex flex-wrap gap-2">
        {unknown.kind === "batteryChemistry" ? (
          unknown.options.map((c) => (
            <Button key={c} variant="secondary" onClick={() => answerChemistry(c)}>
              {copy.fields.chemistry[c]}
            </Button>
          ))
        ) : (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (parsed > 0) onChange((a) => ({ ...a, appliances: a.appliances.map((x) => (x.id === unknown.applianceId ? { ...x, typedWatts: parsed } : x)) }));
            }}
          >
            <input
              inputMode="decimal"
              aria-label={copy.review.wattsPrompt(nameOf(unknown.applianceId))}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="min-h-12 w-28 rounded-sm border border-hairline bg-transparent px-3 text-lg tabular-nums"
            />
            <Button type="submit" disabled={!(parsed > 0)}>
              {copy.review.save}
            </Button>
          </form>
        )}
        <Button variant="quiet" onClick={dontKnow}>
          {copy.review.question.dontKnow}
        </Button>
      </div>
    </Card>
  );
}

export function ReviewScreen({ audit, month, onChange, readOnly = false, photos, nightHref }: ReviewScreenProps): ReactNode {
  const { rows, pending } = reviewRows(audit);
  const quote = activeQuote(audit);
  const view = useMemo(() => (quote && !readOnly ? buildNightView(nightInput(audit, quote, false), audit.sun, audit.dontKnow, month) : null), [audit, quote, month, readOnly]);
  if (rows.length === 0 && audit.appliances.length === 0) return <p className="text-lg">{copy.review.nothingRead}</p>;
  return (
    <>
      <h1 className="mb-2 text-3xl font-semibold leading-tight">{rows.length > 0 ? copy.review.title(rows.length) : copy.review.titleNone}</h1>
      {rows.length > 0 ? <Quiet className="mb-6">{readOnly ? copy.review.readOnly : pending > 0 ? copy.review.pending(pending) : copy.review.allDone}</Quiet> : null}
      {view?.question.kind === "ask" ? (
        <div className="mb-8">
          <QuestionCard key={unknownKey(view.question.question.unknown)} question={view.question.question} audit={audit} onChange={onChange} />
        </div>
      ) : view?.question.kind === "settled" ? (
        <Quiet className="mb-8">{copy.review.question.settled}</Quiet>
      ) : null}
      {audit.appliances.map((a) => (
        <ApplianceGroup key={a.id} appliance={a} overrides={audit.overrides} readOnly={readOnly} photos={photos} onChange={onChange} />
      ))}
      {audit.quotes.map((q, i) => (
        <QuoteGroup key={q.id} quote={q} index={i} readOnly={readOnly} photos={photos} onChange={onChange} />
      ))}
      {readOnly ? null : (
        <BottomBar>
          {pending > 0 ? (
            <Button className="w-full" disabled>
              {copy.review.confirmAll}
            </Button>
          ) : (
            <ButtonLink href={nightHref} className="w-full">
              {copy.review.confirmAll}
            </ButtonLink>
          )}
        </BottomBar>
      )}
    </>
  );
}

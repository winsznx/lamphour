import type { Metadata } from "next";
import Image from "next/image";
import type { ReactNode } from "react";
import { Quiet, Screen } from "@/components/ui";
import { copy } from "@/content/copy";
import { number } from "@/lib/format";
import { CHECKS, READING, type ReadingSet } from "@/lib/evidence-data";

export const metadata: Metadata = { title: `${copy.evidence.title} | ${copy.brand.name}` };

const REPO = "https://github.com/winsznx/lamphour";

function CommitLink({ commit }: { commit: string }): ReactNode {
  return (
    <a href={`${REPO}/commit/${commit}`} className="underline underline-offset-2" rel="noreferrer" target="_blank">
      {commit}
    </a>
  );
}

function ReadingSetView({ set, kind }: { set: ReadingSet; kind: "labels" | "quotes" }): ReactNode {
  const t = copy.evidence.reading;
  const k = t[kind];
  return (
    <>
      <h3 className="mb-3 text-lg font-semibold">{k.title}</h3>
      <dl className="grid grid-cols-[minmax(7rem,auto)_1fr] gap-x-4 gap-y-2">
        <dt className="text-quiet">{k.items}</dt>
        <dd className="tabular-nums">{set.items}</dd>
        <dt className="text-quiet">{t.source}</dt>
        <dd>{k.source}</dd>
        <dt className="text-quiet">{t.method}</dt>
        <dd>{k.method}</dd>
        <dt className="text-quiet">{t.model}</dt>
        <dd>{set.model ?? t.noModel}</dd>
        <dt className="text-quiet">{t.exact}</dt>
        <dd className="text-2xl tabular-nums">{t.exactValue(set.fieldsExact, set.fieldsPrinted)}</dd>
        <dt className="text-quiet">{t.perfect}</dt>
        <dd className="tabular-nums">{t.exactValue(set.perfect, set.items)}</dd>
        <dt className="text-quiet">{t.invented}</dt>
        <dd className="text-2xl tabular-nums">{set.invented}</dd>
        {set.medianMs !== null ? (
          <>
            <dt className="text-quiet">{t.median}</dt>
            <dd className="tabular-nums">{t.seconds((set.medianMs / 1000).toFixed(1))}</dd>
          </>
        ) : null}
      </dl>
      {set.sources && set.sources.length > 0 ? (
        <ul className="mt-4 grid gap-1 text-sm">
          {set.sources.map((s) => (
            <li key={s.item}>
              <a href={s.url} className="underline underline-offset-2" rel="noreferrer" target="_blank">
                {s.item}
              </a>
              <span className="text-quiet">{t.accessed(s.accessed)}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <h4 className="mt-6 font-semibold">{t.misses}</h4>
      {set.misses.length === 0 ? (
        <Quiet className="mt-2">{t.noMisses}</Quiet>
      ) : (
        <table className="mt-2 w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-hairline">
              <th className="py-2 pr-2 font-normal text-quiet">{t.missColumns.crop}</th>
              <th className="py-2 pr-2 font-normal text-quiet">{t.missColumns.printed}</th>
              <th className="py-2 font-normal text-quiet">{t.missColumns.read}</th>
            </tr>
          </thead>
          <tbody>
            {set.misses.map((m) => (
              <tr key={`${m.item}-${m.field}`} className="border-b border-hairline align-top">
                <td className="py-2 pr-2">
                  {m.crop ? <Image src={m.crop} alt={m.printed} width={96} height={48} unoptimized className="h-12 w-auto rounded-sm" /> : null}
                  <span className="block text-quiet">{t.missWhere(m.item, m.field)}</span>
                </td>
                <td className="py-2 pr-2 tabular-nums">{m.printed}</td>
                <td className="py-2 tabular-nums text-fail">{m.read ?? t.readNothing}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

function Reading(): ReactNode {
  if (READING.status === "pending") return <Quiet>{copy.evidence.pendingReading}</Quiet>;
  const r = READING;
  return (
    <>
      {r.labels ? <ReadingSetView set={r.labels} kind="labels" /> : <Quiet>{copy.evidence.pendingLabels}</Quiet>}
      <div className="mt-8">{r.quotes ? <ReadingSetView set={r.quotes} kind="quotes" /> : <Quiet>{copy.evidence.pendingQuotes}</Quiet>}</div>
      <Quiet className="mt-3 text-sm">
        {copy.evidence.reading.ranOn(r.site)} <CommitLink commit={r.commit} />
        {copy.evidence.commitDate(r.generated)}
      </Quiet>
    </>
  );
}

function PrimarySource(): ReactNode {
  const t = copy.evidence.primarySource;
  const { source, rows } = CHECKS.primarySource;
  return (
    <>
      <p>{t.intro}</p>
      <table className="mt-4 w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-hairline text-sm text-quiet">
            <th className="py-2 pr-2 font-normal" />
            <th className="py-2 pr-2 text-right font-normal">{t.published}</th>
            <th className="py-2 pr-2 text-right font-normal">{t.engine}</th>
            <th className="py-2 text-right font-normal" />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.currentAmps} className="border-b border-hairline">
              <td className="whitespace-nowrap py-2 pr-2 tabular-nums">{t.current(number(r.currentAmps))}</td>
              <td className="py-2 pr-2 text-right tabular-nums">{t.minutes(number(r.publishedMinutes))}</td>
              <td className="py-2 pr-2 text-right tabular-nums">{t.minutes(number(Math.round(r.engineMinutes)))}</td>
              <td className="py-2 text-right text-sm tabular-nums text-quiet">{t.within(Math.max(0.1, Math.abs(r.error * 100)).toFixed(1))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Quiet className="mt-3">{t.fitted}</Quiet>
      <p className="mt-3 text-sm">
        {t.source}:{" "}
        <a href={source.url} className="underline underline-offset-2" rel="noreferrer" target="_blank">
          {source.maker}, {source.document}
        </a>
      </p>
    </>
  );
}

function SunPosition(): ReactNode {
  const t = copy.evidence.sun;
  const { source, rows } = CHECKS.sunPosition;
  return (
    <>
      <p>{t.intro}</p>
      <table className="mt-4 w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-hairline text-sm text-quiet">
            <th className="py-2 pr-2 font-normal" />
            <th className="py-2 pr-2 text-right font-normal">{t.published}</th>
            <th className="py-2 text-right font-normal">{t.engine}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name} className="border-b border-hairline">
              <td className="py-2 pr-2 text-sm">{t.names[r.name]}</td>
              <td className="py-2 pr-2 text-right tabular-nums">{r.published.toFixed(3)}</td>
              <td className="py-2 text-right tabular-nums">{r.engine.toFixed(3)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-sm">
        {copy.evidence.primarySource.source}:{" "}
        <a href={source.url} className="underline underline-offset-2" rel="noreferrer" target="_blank">
          {source.document}
        </a>
      </p>
    </>
  );
}

export default function Page() {
  return (
    <Screen>
      <h1 className="text-4xl font-semibold">{copy.evidence.title}</h1>
      <section className="mt-10">
        <h2 className="mb-4 text-2xl font-semibold">{copy.evidence.reading.title}</h2>
        <Reading />
      </section>
      <section className="mt-12">
        <h2 className="mb-4 text-2xl font-semibold">{copy.evidence.primarySource.title}</h2>
        <PrimarySource />
      </section>
      <section className="mt-12">
        <h2 className="mb-4 text-2xl font-semibold">{copy.evidence.sun.title}</h2>
        <SunPosition />
      </section>
      <Quiet className="mt-10 text-sm">
        {copy.evidence.commitLead} <CommitLink commit={CHECKS.commit} />
        {copy.evidence.commitDate(CHECKS.generated)}
      </Quiet>
    </Screen>
  );
}

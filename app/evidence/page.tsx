import type { Metadata } from "next";
import Image from "next/image";
import type { ReactNode } from "react";
import { Quiet, Screen } from "@/components/ui";
import { copy } from "@/content/copy";
import { number } from "@/lib/format";
import { CHECKS, MEASURED_RUN, READING } from "@/lib/evidence-data";

export const metadata: Metadata = { title: `${copy.evidence.title} | ${copy.brand.name}` };

const REPO = "https://github.com/winsznx/lamphour";

function CommitLink({ commit }: { commit: string }): ReactNode {
  return (
    <a href={`${REPO}/commit/${commit}`} className="underline underline-offset-2" rel="noreferrer" target="_blank">
      {commit}
    </a>
  );
}

function Reading(): ReactNode {
  const t = copy.evidence.reading;
  if (READING.status === "pending") return <Quiet>{copy.evidence.pendingReading}</Quiet>;
  const r = READING;
  return (
    <>
      <dl className="grid grid-cols-[minmax(7rem,auto)_1fr] gap-x-4 gap-y-2">
        <dt className="text-quiet">{t.photos}</dt>
        <dd className="tabular-nums">{r.photos}</dd>
        <dt className="text-quiet">{t.source}</dt>
        <dd>{r.source}</dd>
        <dt className="text-quiet">{t.method}</dt>
        <dd>{r.method}</dd>
        <dt className="text-quiet">{t.model}</dt>
        <dd>{r.model}</dd>
        <dt className="text-quiet">{t.exact}</dt>
        <dd className="text-2xl tabular-nums">{t.exactValue(r.fieldsExact, r.fieldsPrinted)}</dd>
        <dt className="text-quiet">{t.invented}</dt>
        <dd className="text-2xl tabular-nums">{r.invented}</dd>
      </dl>
      <h3 className="mt-6 font-semibold">{t.misses}</h3>
      {r.misses.length === 0 ? (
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
            {r.misses.map((m) => (
              <tr key={`${m.photo}-${m.field}`} className="border-b border-hairline align-top">
                <td className="py-2 pr-2">{m.crop ? <Image src={m.crop} alt={m.printed} width={96} height={48} unoptimized className="h-12 w-auto rounded-sm" /> : m.field}</td>
                <td className="py-2 pr-2 tabular-nums">{m.printed}</td>
                <td className="py-2 tabular-nums text-fail">{m.read ?? t.readNothing}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <Quiet className="mt-3 text-sm">
        {copy.evidence.commit}: <CommitLink commit={r.commit} />
      </Quiet>
    </>
  );
}

function MeasuredRun(): ReactNode {
  const t = copy.evidence.run;
  if (MEASURED_RUN.status === "pending") return <Quiet>{t.pending}</Quiet>;
  const r = MEASURED_RUN;
  const difference = Math.round(r.measuredMinutes - r.predicted.likely);
  const inside = r.measuredMinutes >= r.predicted.early && r.measuredMinutes <= r.predicted.late;
  return (
    <>
      <p className="mb-4 border-l-2 border-ink pl-3">{t.label}</p>
      <dl className="grid grid-cols-[minmax(7rem,auto)_1fr] gap-x-4 gap-y-2">
        <dt className="text-quiet">{t.system}</dt>
        <dd>{r.system}</dd>
        <dt className="text-quiet">{t.load}</dt>
        <dd>{r.load}</dd>
        <dt className="text-quiet">{t.predicted}</dt>
        <dd className="tabular-nums">{t.range(number(Math.round(r.predicted.early)), number(Math.round(r.predicted.likely)), number(Math.round(r.predicted.late)))}</dd>
        <dt className="text-quiet">{t.predictedAt}</dt>
        <dd>
          <CommitLink commit={r.predictionCommit} />
        </dd>
        <dt className="text-quiet">{t.measured}</dt>
        <dd className="text-2xl tabular-nums">{t.afterStart(number(Math.round(r.measuredMinutes)))}</dd>
        <dt className="text-quiet">{t.difference}</dt>
        <dd className={`text-2xl tabular-nums ${inside ? "" : "text-fail"}`}>{t.minutes(`${difference > 0 ? "+" : ""}${difference}`)}</dd>
      </dl>
      <p className={`mt-3 ${inside ? "" : "text-fail"}`}>{inside ? t.inside : t.miss}</p>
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
        <h2 className="mb-4 text-2xl font-semibold">{copy.evidence.run.title}</h2>
        <MeasuredRun />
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

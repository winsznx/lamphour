import Link from "next/link";
import type { ReactNode } from "react";
import { NightStrip } from "@/components/night/night-strip";
import { Timeline } from "@/components/night/timeline";
import { SurgeDial } from "@/components/night/surge-dial";
import { ButtonLink, Quiet } from "@/components/ui";
import { copy } from "@/content/copy";
import { DEMO_AUDIT, DEMO_IS_SAMPLE } from "@/data/demo-flat/flat";
import { activeQuote, nightInput } from "@/lib/audit";
import { CHECKS, READING } from "@/lib/evidence-data";
import { clock, number, numberWord, roundedClock, watts } from "@/lib/format";
import { applianceNames } from "@/lib/names";
import { buildNightView } from "@/lib/night-view";
import { TiredSection } from "./tired-section";

const REPO = "https://github.com/winsznx/lamphour";
const DEMO_MONTH = 12;

function Section({ label, claim, line, children, layout = "stack" }: { label: string; claim: string; line: string; children: ReactNode; layout?: "stack" | "split" | "split-reverse" }): ReactNode {
  const split = layout !== "stack";
  return (
    <section className="flex min-h-svh items-center border-t border-hairline py-16">
      <div className={`mx-auto grid w-full max-w-5xl gap-10 px-4 ${split ? "md:grid-cols-2 md:items-center" : ""}`}>
        <div className={layout === "split-reverse" ? "md:order-2" : ""}>
          <p className="text-quiet">{label}</p>
          <h2 className="mt-3 text-4xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">{claim}</h2>
          <p className="mt-5 max-w-prose text-xl text-quiet">{line}</p>
        </div>
        <div className={layout === "split-reverse" ? "md:order-1" : ""}>{children}</div>
      </div>
    </section>
  );
}

export default function Page() {
  const quote = activeQuote(DEMO_AUDIT);
  if (!quote) return null;
  const view = buildNightView(nightInput(DEMO_AUDIT, quote, false), DEMO_AUDIT.sun, [], DEMO_MONTH);
  const result = view.outcome.kind === "night" ? view.outcome.result : null;
  const nameOf = applianceNames(DEMO_AUDIT);
  const cutoff = result?.cutoff.likely ?? null;
  const plan = view.plan.kind === "plan" ? view.plan : null;
  const morning = result ? clock(result.outage.startMinute + result.outage.durationMinutes) : "";
  const worst = view.surge?.worst ?? null;
  const fridgeRead = DEMO_AUDIT.appliances.find((a) => a.type === "fridge")?.read ?? null;
  const quoteViews = DEMO_AUDIT.quotes.map((q) => buildNightView(nightInput({ ...DEMO_AUDIT, plan: null }, q, false), DEMO_AUDIT.sun, [], DEMO_MONTH));
  const t = copy.landing;

  return (
    <main>
      <section className="flex min-h-svh items-center py-6 md:py-10">
        <div className="mx-auto grid w-full max-w-5xl gap-6 px-4 md:grid-cols-[1.1fr_1fr] md:items-center md:gap-10">
          <div>
            <p className="text-quiet">{t.hero.label}</p>
            <h1 className="mt-2 text-[2.5rem] font-semibold leading-none tracking-tight sm:text-7xl sm:leading-[1.02]">{t.hero.claim}</h1>
            <p className="mt-4 max-w-prose text-xl text-quiet md:mt-5">{t.hero.line}</p>
            <div className="mt-6 flex flex-wrap gap-2 md:mt-8">
              <ButtonLink href="/flat/demo">{DEMO_IS_SAMPLE ? t.hero.openSample : t.hero.openDemo}</ButtonLink>
              <ButtonLink href="/audit" variant="secondary">
                {t.hero.startAudit}
              </ButtonLink>
            </div>
          </div>
          <div aria-hidden>{result ? <Timeline result={result} nameOf={nameOf} compact /> : null}</div>
        </div>
      </section>

      <Section label={t.labels.label} claim={t.labels.claim} line={DEMO_IS_SAMPLE ? t.labels.sampleLine : t.labels.line} layout="split">
        {fridgeRead ? (
          <ul className="rounded-sm border border-hairline p-5">
            {(["volts", "amps", "hertz"] as const).map((field) => {
              const r = fridgeRead[field];
              if (!r) return null;
              return (
                <li key={field} className="flex items-baseline justify-between border-t border-hairline py-3 first:border-t-0">
                  <span className="text-quiet">{copy.fields.label[field]}</span>
                  <span className="text-right">
                    <span className="text-3xl font-semibold tabular-nums">{number(r.value)}</span>
                    <span className="ml-1 text-quiet">{copy.fields.units[field]}</span>
                    {r.source.kind !== "text" ? <span className="block text-sm text-quiet">{copy.review.asPrinted(r.source.printed)}</span> : null}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : null}
      </Section>

      {result && cutoff !== null ? (
        <Section label={t.tonight.label} claim={t.tonight.claim(roundedClock(cutoff))} line={t.tonight.line} layout="split-reverse">
          <div className="md:hidden">
            <Timeline result={result} nameOf={nameOf} compact />
          </div>
          <div className="hidden md:block">
            <Timeline result={result} nameOf={nameOf} />
          </div>
        </Section>
      ) : null}

      {plan ? (
        <Section label={t.morning.label} claim={t.morning.claim(numberWord(plan.switchOffs.length), morning)} line={t.morning.line(numberWord(plan.switchOffs.length))}>
          <ol className="max-w-xl space-y-3 text-2xl tabular-nums">
            {plan.switchOffs.map((s) => (
              <li key={s.applianceId} className="flex gap-4 border-t border-hairline pt-3">
                <span className="w-20 shrink-0">{clock((result?.outage.startMinute ?? 0) + s.atMinute)}</span>
                <span>{t.morning.off(nameOf(s.applianceId))}</span>
              </li>
            ))}
          </ol>
        </Section>
      ) : null}

      {worst && worst.limitWatts !== null ? (
        <Section label={t.fridge.label} claim={t.fridge.claim} line={t.fridge.line} layout="split">
          <SurgeDial
            demand={{ low: Math.min(worst.demand.early, worst.demand.late), likely: worst.demand.likely, high: Math.max(worst.demand.early, worst.demand.late) }}
            limit={worst.limitWatts}
            fails={worst.starts === false}
          />
          <Quiet className="mt-4 text-center">{copy.night.surge.dial(watts(worst.demand.likely), watts(worst.limitWatts))}</Quiet>
        </Section>
      ) : null}

      <Section label={t.threeQuotes.label} claim={t.threeQuotes.claim} line={t.threeQuotes.line}>
        <div className="grid gap-6 md:grid-cols-3">
          {quoteViews.map((v, i) =>
            v.outcome.kind === "night" ? (
              <div key={DEMO_AUDIT.quotes[i]?.id ?? i}>
                <p className="mb-2 font-semibold">
                  {copy.compare.quoteName(i + 1)}
                  <span className={`ml-2 font-normal ${v.outcome.result.reachesMorning ? "text-morning" : "text-quiet"}`}>
                    {v.outcome.result.cutoff.likely === null ? copy.compare.lastsTillMorning : roundedClock(v.outcome.result.cutoff.likely)}
                  </span>
                </p>
                <div className="md:hidden">
                  <NightStrip result={v.outcome.result} />
                </div>
                <div className="hidden md:block">
                  <Timeline result={v.outcome.result} nameOf={nameOf} compact />
                </div>
              </div>
            ) : null,
          )}
        </div>
      </Section>

      <TiredSection />

      <Section
        label={t.checked.label}
        claim={t.checked.claim}
        line={READING.status === "done" && READING.labels ? t.checked.line : t.checked.lineBeforeReading}
        layout="split"
      >
        <dl className="grid gap-6">
          {CHECKS.primarySource.rows.map((r) => (
            <div key={r.currentAmps} className="border-t border-hairline pt-3">
              <dt className="text-quiet">{copy.evidence.primarySource.title}, {copy.evidence.primarySource.current(number(r.currentAmps))}</dt>
              <dd className="mt-1 text-3xl tabular-nums">{copy.evidence.primarySource.within(Math.max(0.1, Math.abs(r.error * 100)).toFixed(1))}</dd>
            </div>
          ))}
          {READING.status === "done" && READING.labels ? (
            <div className="border-t border-hairline pt-3">
              <dt className="text-quiet">{t.checked.labelsExact}</dt>
              <dd className="mt-1 text-3xl tabular-nums">{copy.evidence.reading.exactValue(READING.labels.fieldsExact, READING.labels.fieldsPrinted)}</dd>
            </div>
          ) : null}
        </dl>
        <ButtonLink href="/audit" className="mt-8">
          {t.checked.startAudit}
        </ButtonLink>
      </Section>

      <footer className="border-t border-hairline">
        <div className="mx-auto flex max-w-5xl flex-wrap gap-x-6 gap-y-1 px-4 py-8 text-quiet">
          <Link href="/evidence" className="inline-flex min-h-12 items-center hover:text-ink">
            {t.footer.evidence}
          </Link>
          <Link href="/how" className="inline-flex min-h-12 items-center hover:text-ink">
            {t.footer.how}
          </Link>
          <Link href="/privacy" className="inline-flex min-h-12 items-center hover:text-ink">
            {t.footer.privacy}
          </Link>
          <Link href="/docs" className="inline-flex min-h-12 items-center hover:text-ink">
            {t.footer.docs}
          </Link>
          <a href={REPO} className="inline-flex min-h-12 items-center hover:text-ink" rel="noreferrer" target="_blank">
            {t.footer.repo}
          </a>
          <p className="inline-flex min-h-12 w-full items-center text-sm">{t.footer.solarCredit}</p>
        </div>
      </footer>
    </main>
  );
}

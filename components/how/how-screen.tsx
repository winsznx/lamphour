"use client";

import type { ReactNode } from "react";
import { Stepper } from "@/components/stepper";
import { Button, ButtonLink, Card, Quiet } from "@/components/ui";
import { copy } from "@/content/copy";
import {
  assumptionById,
  HOW_ORDER,
  LIKELY_CHEMISTRY_WHEN_UNKNOWN,
  SUN_DATA_SOURCE,
  SUN_POSITION_SOURCE,
  TRANSPOSITION_SOURCE,
  type Assumption,
  type HowAssumptionId,
  type Source,
} from "@/engine/assumptions";
import { chemistryFor, runNight } from "@/engine/night";
import { activeQuote, nightInput, toSystemQuote, type Audit } from "@/lib/audit";
import type { AuditChange } from "@/lib/audit-store";
import { number, percent, roundedClock } from "@/lib/format";

const GEOMETRY: ReadonlySet<HowAssumptionId> = new Set(["panelTilt", "panelAzimuthOffset"]);

function show(assumption: Assumption, value: number): string {
  const unit = copy.how.units[assumption.unit];
  if (assumption.unit === "fraction") return unit(percent(value));
  if (assumption.unit === "percent-per-degree") return unit(number(value));
  return unit(number(Number(value.toFixed(3))));
}

function SourceCell({ source }: { source: Source }): ReactNode {
  const kind = copy.how.from[source.kind];
  return (
    <p className="mt-1 text-sm text-quiet">
      {kind}
      {source.kind !== "judgement" ? (
        <>
          {": "}
          {source.url ? (
            <a href={source.url} className="underline underline-offset-2" rel="noreferrer" target="_blank">
              {source.title}
            </a>
          ) : (
            source.title
          )}
        </>
      ) : null}
      {". "}
      {source.detail}
    </p>
  );
}

function Row({ assumption, name, override, onChange, fixed }: { assumption: Assumption; name: string; override: number | undefined; onChange: (v: number | undefined) => void; fixed: boolean }): ReactNode {
  const value = override ?? assumption.likely;
  return (
    <li className="border-t border-hairline py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="font-semibold">{name}</h3>
        <p className="text-sm text-quiet">
          {copy.how.columns.range}: {copy.how.range(show(assumption, assumption.low), show(assumption, assumption.high))}
        </p>
      </div>
      {fixed ? (
        <p className="mt-2 text-2xl tabular-nums">{show(assumption, value)}</p>
      ) : (
        <div className="mt-2">
          <Stepper
            label={name}
            value={value}
            min={assumption.low}
            max={assumption.high}
            step={assumption.step}
            display={show(assumption, value)}
            onChange={onChange}
          />
          {override !== undefined ? (
            <div className="mt-1 flex items-center justify-between">
              <span className="text-sm text-quiet">{copy.how.yours}</span>
              <Button variant="quiet" onClick={() => onChange(undefined)}>
                {copy.how.reset}
              </Button>
            </div>
          ) : null}
        </div>
      )}
      <SourceCell source={assumption.source} />
    </li>
  );
}

export function HowScreen({ audit, onChange, evidenceHref }: { audit: Audit; onChange: AuditChange; evidenceHref: string }): ReactNode {
  const quote = activeQuote(audit);
  const system = quote ? toSystemQuote(quote) : null;
  const chemistry = system ? chemistryFor(system, "likely") : LIKELY_CHEMISTRY_WHEN_UNKNOWN;
  const outcome = quote ? runNight(nightInput(audit, quote, true)) : null;
  const setOverride = (id: string, value: number | undefined): void =>
    onChange((a) => {
      const overrides = { ...a.overrides };
      if (value === undefined) delete overrides[id];
      else overrides[id] = value;
      return { ...a, overrides };
    });
  const chemistryName = copy.fields.chemistry[chemistry];
  const chemistryLine =
    !system || system.batteryChemistry === null
      ? copy.how.chemistry.assumed
      : quote?.answers.batteryChemistry === system.batteryChemistry && !quote.review.batteryChemistry
        ? copy.how.chemistry.fromAnswer(chemistryName)
        : copy.how.chemistry.fromQuote(chemistryName);
  const sun = audit.sun;

  return (
    <>
      <h1 className="text-4xl font-semibold">{copy.how.title}</h1>
      {outcome?.kind === "night" ? (
        <p className="mt-3 text-2xl tabular-nums">
          {outcome.result.cutoff.likely === null
            ? copy.night.reachMorning(percent(outcome.result.chargeAtEnd))
            : copy.night.lightsOut(roundedClock(outcome.result.cutoff.likely))}
        </p>
      ) : null}

      <section className="mt-8">
        <Card title={copy.how.chemistry.title}>
          <p>{chemistryLine}</p>
          <Quiet className="mt-2">{copy.how.chemistry.peukertNote}</Quiet>
        </Card>
      </section>

      <ol className="mt-6">
        <li className="border-t border-hairline py-4">
          <h3 className="font-semibold">{copy.how.assumptions.batteryHealth}</h3>
          <p className="mt-2 text-2xl tabular-nums">{copy.night.health.value(percent(audit.health))}</p>
          <p className="mt-1 text-sm text-quiet">{audit.health === 1 ? copy.how.from.default : copy.how.from.answer}</p>
        </li>
        {HOW_ORDER.map((id) => {
          const assumption = assumptionById(id, chemistry);
          if (!assumption) return null;
          return (
            <Row
              key={id}
              assumption={assumption}
              name={copy.how.assumptions[id]}
              override={audit.overrides[id]}
              onChange={(v) => setOverride(id, v)}
              fixed={GEOMETRY.has(id)}
            />
          );
        })}
      </ol>
      <Quiet className="mt-2 text-sm">{copy.how.fixedGeometry}</Quiet>

      <section className="mt-10">
        <h2 className="text-2xl font-semibold">{copy.how.sources.title}</h2>
        <h3 className="mt-6 font-semibold">{copy.how.sources.sun}</h3>
        <ol className="mt-2 list-decimal space-y-2 pl-5">
          {copy.how.sources.sunSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p className="mt-4 text-sm">{copy.how.sources.sunCredit}</p>
        {sun ? (
          <p className="mt-2 text-sm text-quiet">
            {copy.how.sources.sunVersion(sun.source.version, sun.source.accessed, copy.how.sources.years(sun.source.years.start, sun.source.years.end))}
          </p>
        ) : null}
        <div className="mt-4 space-y-3">
          <SourceCell source={SUN_DATA_SOURCE} />
          <SourceCell source={SUN_POSITION_SOURCE} />
          <SourceCell source={TRANSPOSITION_SOURCE} />
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-semibold">{copy.how.rules.title}</h2>
        <ul className="mt-3 space-y-2">
          {copy.how.rules.lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <ButtonLink href={evidenceHref} variant="secondary" className="mt-6">
          {copy.how.evidenceLink}
        </ButtonLink>
      </section>
    </>
  );
}

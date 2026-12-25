"use client";

import type { ReactNode } from "react";
import { Stepper } from "@/components/stepper";
import { Button, ButtonLink, Card, Quiet } from "@/components/ui";
import { copy } from "@/content/copy";
import type { NightResult } from "@/engine/types";
import { MAX_QUOTES, nightInput, type Audit, type AuditQuote } from "@/lib/audit";
import type { AuditChange } from "@/lib/audit-store";
import { hoursText, kwh, naira, percent, roundedClock } from "@/lib/format";
import { applianceNames } from "@/lib/names";
import { buildNightView, type NightView } from "@/lib/night-view";

interface Column {
  quote: AuditQuote;
  view: NightView;
  result: NightResult | null;
}

function yesNo(value: boolean | null): string {
  if (value === null) return copy.compare.unknown;
  return value ? copy.common.yes : copy.common.no;
}

function refilledBy(view: NightView): string {
  const refill = view.refill;
  if (refill.kind === "panels") {
    return refill.typical.fullAt !== null ? roundedClock(refill.typical.fullAt) : copy.compare.notRefilled(percent(refill.typical.chargeAtMidnight));
  }
  if (refill.kind === "charger") return copy.compare.chargerHours(hoursText(refill.hours));
  return copy.compare.unknown;
}

export function CompareScreen({ audit, month, onChange, readOnly, addHref }: { audit: Audit; month: number; onChange: AuditChange; readOnly: boolean; addHref: string }): ReactNode {
  const columns: Column[] = audit.quotes.slice(0, MAX_QUOTES).map((quote) => {
    const view = buildNightView(nightInput({ ...audit, plan: null }, quote, false), audit.sun, audit.dontKnow, month);
    return { quote, view, result: view.outcome.kind === "night" ? view.outcome.result : null };
  });
  const nameOf = applianceNames(audit);
  const motorId = columns
    .flatMap((c) => c.view.surge?.motors ?? [])
    .reduce<{ id: string; watts: number } | null>((best, m) => (best && best.watts >= m.aloneWatts ? best : { id: m.applianceId, watts: m.aloneWatts }), null)?.id;

  if (columns.length < 2) {
    return (
      <>
        <h1 className="text-4xl font-semibold">{copy.compare.title}</h1>
        <Card>
          <p className="text-lg">{copy.compare.empty}</p>
          {readOnly ? null : (
            <ButtonLink href={addHref} className="mt-4">
              {copy.compare.add}
            </ButtonLink>
          )}
        </Card>
      </>
    );
  }

  const rows: { label: string; cell: (c: Column) => string; tone?: (c: Column) => string }[] = [
    { label: copy.compare.rows.price, cell: (c) => (c.view.input.system.totalPriceNaira !== null ? naira(c.view.input.system.totalPriceNaira) : copy.compare.unknown) },
    {
      label: copy.compare.rows.lightsOut,
      cell: (c) => (c.result === null ? copy.compare.noBattery : c.result.cutoff.likely === null ? copy.compare.lastsTillMorning : roundedClock(c.result.cutoff.likely)),
      tone: (c) => (c.result?.cutoff.likely === null ? "text-morning" : ""),
    },
    {
      label: copy.compare.rows.reachesMorning,
      cell: (c) => (c.result ? (c.result.reachesMorning ? copy.compare.morningYes : copy.compare.morningNo) : copy.compare.unknown),
      tone: (c) => (c.result?.reachesMorning ? "text-morning" : ""),
    },
    { label: copy.compare.rows.usableKWh, cell: (c) => (c.result ? kwh(c.result.runs.likely.usableWh / 1000) : copy.compare.unknown) },
    ...(motorId
      ? [
          {
            label: copy.compare.rows.startsMotor(nameOf(motorId)),
            cell: (c: Column) => yesNo(c.view.surge?.motors.find((m) => m.applianceId === motorId)?.starts ?? null),
            tone: (c: Column) => (c.view.surge?.motors.find((m) => m.applianceId === motorId)?.starts === false ? "text-fail" : ""),
          },
        ]
      : []),
    {
      label: copy.compare.rows.carriesAll,
      cell: (c) => yesNo(c.view.surge?.carriesAll ?? null),
      tone: (c) => (c.view.surge?.carriesAll === false ? "text-fail" : ""),
    },
    { label: copy.compare.rows.refilledBy, cell: (c) => refilledBy(c.view) },
    {
      label: copy.compare.rows.nairaPerKWh,
      cell: (c) => {
        const price = c.view.input.system.totalPriceNaira;
        const usable = c.result ? c.result.runs.likely.usableWh / 1000 : 0;
        return price !== null && usable > 0 ? naira(Math.round(price / usable)) : copy.compare.unknown;
      },
    },
  ];

  return (
    <>
      <h1 className="text-4xl font-semibold">{copy.compare.title}</h1>
      <Quiet className="mt-2 sm:hidden">{copy.compare.swipe}</Quiet>
      <div className="mt-6 overflow-x-auto overscroll-x-contain [scroll-snap-type:x_mandatory] [scroll-padding-left:8.5rem]">
        <table className="w-full min-w-[calc(8.5rem+3*10rem)] border-collapse text-left sm:min-w-0">
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-[1] w-34 bg-face" />
              {columns.map((c, i) => (
                <th key={c.quote.id} scope="col" className="w-40 snap-start px-3 pb-3 align-bottom text-lg font-semibold">
                  {copy.compare.quoteName(i + 1)}
                  {readOnly ? null : (
                    <Button
                      variant="quiet"
                      className="block px-0 text-sm font-normal"
                      onClick={() => onChange((a) => ({ ...a, quotes: a.quotes.filter((q) => q.id !== c.quote.id), activeQuoteId: a.activeQuoteId === c.quote.id ? null : a.activeQuoteId }))}
                    >
                      {copy.common.remove}
                    </Button>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="border-t border-hairline">
                <th scope="row" className="sticky left-0 z-[1] w-34 bg-face py-3 pr-3 text-sm font-normal text-quiet">
                  {row.label}
                </th>
                {columns.map((c) => (
                  <td key={c.quote.id} className={`snap-start px-3 py-3 text-lg tabular-nums ${row.tone?.(c) ?? ""}`}>
                    {row.cell(c)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!readOnly && audit.quotes.length < MAX_QUOTES ? (
        <ButtonLink href={addHref} variant="secondary" className="mt-6">
          {copy.compare.add}
        </ButtonLink>
      ) : null}
      {!readOnly && audit.quotes.length >= MAX_QUOTES ? <Quiet className="mt-6">{copy.compare.limit}</Quiet> : null}
      <div className="mt-8">
        <Card title={copy.night.health.title}>
          <Stepper
            label={copy.night.health.title}
            value={audit.health}
            min={0.5}
            max={1}
            step={0.05}
            display={copy.night.health.value(percent(audit.health))}
            onChange={(health) => onChange((a) => ({ ...a, health }))}
            slider
          />
          <p className="mt-2 text-center tabular-nums">{copy.night.health.value(percent(audit.health))}</p>
        </Card>
      </div>
    </>
  );
}

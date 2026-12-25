"use client";

import { Download, MessageCircle, Printer } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui";
import { copy } from "@/content/copy";
import { assumptionById, HOW_ORDER } from "@/engine/assumptions";
import { applianceWatts } from "@/engine/load";
import { chemistryFor, runNight } from "@/engine/night";
import { planNight } from "@/engine/plan";
import type { SwitchOff, SystemQuote } from "@/engine/types";
import { activeQuote, nightInput, type Audit } from "@/lib/audit";
import { clock, kwh, number, percent, roundedClock, watts } from "@/lib/format";
import { both, hourBlocks } from "@/lib/hours";
import { applianceNames } from "@/lib/names";

function systemLines(system: SystemQuote): string[] {
  const lines: string[] = [];
  if (system.inverterVA !== null) lines.push(copy.schedule.inverter(number(system.inverterVA)));
  else if (system.inverterWatts !== null) lines.push(copy.schedule.inverterWatts(number(system.inverterWatts)));
  if (system.batteryCount !== null && system.batteryVolts !== null && system.batteryAh !== null) {
    lines.push(copy.schedule.batteries(number(system.batteryCount), number(system.batteryVolts), number(system.batteryAh)));
  } else if (system.batteryKWh !== null) lines.push(copy.schedule.batteryKWh(kwh(system.batteryKWh)));
  if (system.panelCount !== null && system.panelWatts !== null) lines.push(copy.schedule.panels(number(system.panelCount), number(system.panelWatts)));
  lines.push(system.batteryChemistry !== null ? copy.schedule.chemistry(copy.fields.chemistry[system.batteryChemistry]) : copy.schedule.chemistryAssumed);
  return lines;
}

function blocksText(hours: readonly boolean[]): string {
  const blocks = hourBlocks(hours);
  if (blocks.length === 0) return copy.schedule.never;
  if (blocks.length === 1 && blocks[0]?.[0] === 0 && blocks[0][1] === 24) return copy.schedule.allDay;
  return blocks.map(([a, b]) => copy.schedule.hoursRange(clock(a * 60), clock(b * 60))).join(", ");
}

function csvCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function ScheduleScreen({ audit }: { audit: Audit }): ReactNode {
  const quote = activeQuote(audit);
  if (!quote) return <p className="text-lg">{copy.schedule.noQuote}</p>;
  const base = nightInput({ ...audit, plan: null }, quote, false);
  const suggested = planNight(base);
  const plan: readonly SwitchOff[] = audit.plan ?? (suggested.kind === "plan" ? suggested.switchOffs : []);
  const outcome = runNight({ ...base, plan });
  const result = outcome.kind === "night" ? outcome.result : null;
  const nameOf = applianceNames(audit);
  const start = result?.outage.startMinute ?? 0;
  const date = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "long", year: "numeric" }).format(new Date());
  const chemistry = chemistryFor(base.system, "likely");
  const offBy = new Map(plan.map((s) => [s.applianceId, clock(start + s.atMinute)]));

  const rows = base.appliances.map((a) => ({
    id: a.id,
    name: a.quantity > 1 ? `${a.name} x ${a.quantity}` : a.name,
    watts: watts(applianceWatts(a, "likely", base.overrides) * a.quantity),
    hours: blocksText(both(a.runs, base.gridOff)),
    off: offBy.get(a.id) ?? "",
  }));

  const instructions = plan.map((s) => copy.schedule.instruction(clock(start + s.atMinute), nameOf(s.applianceId)));
  const cutoffLine = result
    ? result.cutoff.likely === null
      ? copy.schedule.reachMorning(percent(result.chargeAtEnd))
      : copy.schedule.cutoffRange(
          roundedClock(result.cutoff.likely),
          roundedClock(result.cutoff.early ?? result.cutoff.likely),
          result.cutoff.late === null ? clock(start + result.outage.durationMinutes) : roundedClock(result.cutoff.late),
        )
    : "";
  const assumptionLines = [
    copy.schedule.health(percent(audit.health)),
    ...HOW_ORDER.flatMap((id) => {
      const value = audit.overrides[id];
      const assumption = assumptionById(id, chemistry);
      return value !== undefined && assumption ? [copy.schedule.override(copy.how.assumptions[id], number(Number(value.toFixed(3))))] : [];
    }),
    copy.schedule.defaults,
  ];
  const system = systemLines(base.system);
  const place = audit.place?.name ?? "";

  const plainText = [
    copy.schedule.shareTitle(place),
    date,
    ...system,
    "",
    ...rows.map((r) => `${r.name}, ${r.watts} W, ${r.hours}`),
    "",
    copy.schedule.plan,
    ...(instructions.length ? instructions : [copy.schedule.noPlan]),
    "",
    `${copy.schedule.cutoff}: ${cutoffLine}`,
  ].join("\n");

  const downloadCsv = (): void => {
    const lines = [copy.schedule.csvHeader, ...rows.map((r) => [r.name, r.watts, r.hours, r.off])].map((row) => row.map(csvCell).join(","));
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = copy.schedule.csvName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <article className="day-face rounded-sm bg-face p-5 text-ink print:p-0">
      <h1 className="text-3xl font-semibold">{copy.schedule.title}</h1>
      <dl className="mt-4 grid grid-cols-[6rem_1fr] gap-y-1">
        <dt className="text-quiet">{copy.schedule.house}</dt>
        <dd>{place}</dd>
        <dt className="text-quiet">{copy.schedule.date}</dt>
        <dd>{date}</dd>
        <dt className="text-quiet">{copy.schedule.system}</dt>
        <dd>
          {system.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </dd>
      </dl>

      <h2 className="mt-6 text-xl font-semibold">{copy.schedule.appliances}</h2>
      <table className="mt-2 w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-ink text-sm">
            <th className="py-2 pr-2 font-semibold">{copy.schedule.columns.name}</th>
            <th className="py-2 pr-2 text-right font-semibold">{copy.schedule.columns.watts}</th>
            <th className="py-2 font-semibold">{copy.schedule.columns.hours}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-b border-hairline align-top">
              <td className="py-2 pr-2">{r.name}</td>
              <td className="py-2 pr-2 text-right tabular-nums">{r.watts}</td>
              <td className="py-2 text-sm tabular-nums">{r.hours}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 className="mt-6 text-xl font-semibold">{copy.schedule.plan}</h2>
      {instructions.length ? (
        <ol className="mt-2 space-y-1 text-lg tabular-nums">
          {instructions.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ol>
      ) : (
        <p className="mt-2">{copy.schedule.noPlan}</p>
      )}

      <h2 className="mt-6 text-xl font-semibold">{copy.schedule.cutoff}</h2>
      <p className="mt-1 text-2xl tabular-nums">{cutoffLine}</p>

      <h2 className="mt-6 text-xl font-semibold">{copy.schedule.assumptions}</h2>
      <ul className="mt-2 space-y-1 text-sm">
        {assumptionLines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>

      <div className="no-print mt-8 flex flex-col gap-2">
        <Button onClick={() => window.print()}>
          <Printer size={18} aria-hidden />
          {copy.schedule.print}
        </Button>
        <Button variant="secondary" onClick={downloadCsv}>
          <Download size={18} aria-hidden />
          {copy.schedule.csv}
        </Button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(plainText)}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-sm border border-ink/60 px-5 font-medium"
        >
          <MessageCircle size={18} aria-hidden />
          {copy.schedule.whatsapp}
        </a>
      </div>
    </article>
  );
}

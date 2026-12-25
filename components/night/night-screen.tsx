"use client";

import { useMemo, type ReactNode } from "react";
import { BottomBar, Button, ButtonLink, Card, Quiet } from "@/components/ui";
import { Stepper } from "@/components/stepper";
import { copy } from "@/content/copy";
import type { NightResult, SwitchOff } from "@/engine/types";
import { activeQuote, nightInput, type Audit } from "@/lib/audit";
import { clock, hoursText, kwh, list, monthName, percent, roundedClock, watts } from "@/lib/format";
import { applianceNames } from "@/lib/names";
import { buildNightView, type NightView, type RefillRange } from "@/lib/night-view";
import { RefillCurve } from "./refill-curve";
import { SurgeDial } from "./surge-dial";
import { Timeline } from "./timeline";

export interface NightLinks {
  compare: string;
  schedule: string;
  how: string;
  addQuote: string;
  markHours: string;
}

interface NightScreenProps {
  audit: Audit;
  month: number;
  onChange: (change: (audit: Audit) => Audit) => void;
  links: NightLinks;
  onRetrySun?: () => void;
}

const HEALTH_PRESET = 0.7;

function dependsOn(view: NightView): string {
  if (view.question.kind === "ask") return copy.night.dependsOn[view.question.question.unknown.kind];
  return copy.night.dependsOn.assumptions;
}

function Headline({ result, view }: { result: NightResult; view: NightView }): ReactNode {
  const { early, likely, late } = result.cutoff;
  if (likely === null) {
    return (
      <header className="mb-8">
        <h1 className="text-4xl font-semibold leading-tight text-morning sm:text-5xl">
          {copy.night.reachMorning(percent(result.chargeAtEnd))}
        </h1>
        {early !== null ? <Quiet className="mt-3 text-lg">{copy.night.worstCase(roundedClock(early))}</Quiet> : null}
      </header>
    );
  }
  const low = roundedClock(early ?? likely);
  return (
    <header className="mb-8">
      <h1 className="text-5xl font-semibold leading-none tracking-tight sm:text-7xl">
        {copy.night.lightsOutLead}{" "}
        <span>{roundedClock(likely)}</span>
      </h1>
      <Quiet className="mt-4 text-lg">
        {late === null ? copy.night.rangeMorning(low, dependsOn(view)) : copy.night.range(low, roundedClock(late), dependsOn(view))}
      </Quiet>
    </header>
  );
}

function PlanCard({ view, applied, nameOf, onApply, onUndo }: { view: NightView; applied: boolean; nameOf: (id: string) => string; onApply: (plan: readonly SwitchOff[]) => void; onUndo: () => void }): ReactNode {
  const { plan, outcome } = view;
  if (outcome.kind !== "night") return null;
  const start = outcome.result.outage.startMinute;
  const end = start + outcome.result.outage.durationMinutes;
  return (
    <Card title={copy.night.plan.title} tone={plan.kind === "cannot" ? "fail" : "plain"}>
      {applied ? (
        <>
          <p>{copy.night.plan.applied}</p>
          <Button variant="secondary" className="mt-4" onClick={onUndo}>
            {copy.night.plan.undo}
          </Button>
        </>
      ) : plan.kind === "not-needed" ? (
        <p>{copy.night.plan.already}</p>
      ) : plan.kind === "cannot" ? (
        <p>{copy.night.plan.cannot(kwh(plan.extraUsableKWh))}</p>
      ) : (
        <>
          <p className="text-lg">
            {copy.night.plan.sentence(
              list(plan.switchOffs.map((s) => copy.night.plan.step(nameOf(s.applianceId), clock(start + s.atMinute)))),
              clock(end),
              percent(plan.chargeAtEnd),
            )}
          </p>
          <Button className="mt-4" onClick={() => onApply(plan.switchOffs)}>
            {copy.night.plan.apply}
          </Button>
        </>
      )}
    </Card>
  );
}

function SurgeCard({ view, nameOf }: { view: NightView; nameOf: (id: string) => string }): ReactNode {
  const surge = view.surge;
  if (!surge) return null;
  const worst = surge.worst;
  const steady =
    surge.steadyLimitWatts !== null ? copy.night.surge.steady(watts(surge.allOnWatts), watts(surge.steadyLimitWatts)) : null;
  if (!worst) {
    return (
      <Card title={copy.night.surge.titleNone}>
        <p>{copy.night.surge.noMotor}</p>
        {steady ? <Quiet className="mt-2">{steady}</Quiet> : null}
      </Card>
    );
  }
  const name = nameOf(worst.applianceId);
  const others = list(worst.othersRunning.map((id) => `the ${nameOf(id)}`));
  const demand = watts(worst.demand.likely);
  let sentence: string;
  if (worst.limitWatts === null || worst.starts === null) sentence = copy.night.surge.unknownLimit;
  else if (worst.failsAlone) sentence = copy.night.surge.noAlone(name, watts(worst.aloneWatts));
  else if (worst.starts) sentence = others ? copy.night.surge.yes(name, others, demand, watts(worst.limitWatts)) : copy.night.surge.yesAlone(name, demand, watts(worst.limitWatts));
  else sentence = others ? copy.night.surge.no(name, others, demand, watts(worst.limitWatts)) : copy.night.surge.noAlone(name, demand);
  const fails = worst.starts === false;
  return (
    <Card title={copy.night.surge.title(name)} tone={fails ? "fail" : "plain"}>
      {worst.limitWatts !== null ? (
        <SurgeDial
          demand={{ low: Math.min(worst.demand.early, worst.demand.late), likely: worst.demand.likely, high: Math.max(worst.demand.early, worst.demand.late) }}
          limit={worst.limitWatts}
          fails={fails}
        />
      ) : null}
      <p className={`mt-3 text-lg ${fails ? "text-fail" : ""}`}>{sentence}</p>
      {steady ? <Quiet className={`mt-2 ${surge.carriesAll === false ? "text-fail" : ""}`}>{steady}</Quiet> : null}
    </Card>
  );
}

function refillLine(range: RefillRange, full: (t: string) => string, partial: (p: string) => string): string {
  return range.fullAt !== null ? full(roundedClock(range.fullAt)) : partial(percent(range.chargeAtMidnight));
}

function RefillCard({ view, placeName, onRetrySun }: { view: NightView; placeName: string; onRetrySun: (() => void) | undefined }): ReactNode {
  const refill = view.refill;
  if (refill.kind === "none") {
    return view.outcome.kind === "night" ? (
      <Card title={copy.night.refill.title}>
        <p>{copy.night.refill.noPanelsNoCharger}</p>
      </Card>
    ) : null;
  }
  if (refill.kind === "sun-missing") {
    return (
      <Card title={copy.night.refill.title}>
        <p>{copy.night.refill.sunMissing}</p>
        {onRetrySun ? (
          <Button variant="secondary" className="mt-4" onClick={onRetrySun}>
            {copy.common.retry}
          </Button>
        ) : null}
      </Card>
    );
  }
  if (refill.kind === "charger") {
    return (
      <Card title={copy.night.refill.title}>
        <p className="text-lg">{copy.night.refill.noPanels(hoursText(refill.hours))}</p>
      </Card>
    );
  }
  const month = monthName(refill.month);
  return (
    <Card title={copy.night.refill.title}>
      <p className="text-lg">
        {refillLine(refill.typical, (t) => copy.night.refill.full(month, placeName, t), (p) => copy.night.refill.partial(month, placeName, p))}{" "}
        {refillLine(refill.poor, copy.night.refill.poorFull, copy.night.refill.poorPartial)}
      </p>
      <div className="mt-4">
        <RefillCurve typical={refill.typical.hourlyWatts} poor={refill.poor.hourlyWatts} />
      </div>
    </Card>
  );
}

function HealthCard({ health, onChange }: { health: number; onChange: (value: number) => void }): ReactNode {
  return (
    <Card title={copy.night.health.title}>
      <Stepper
        label={copy.night.health.title}
        value={health}
        min={0.5}
        max={1}
        step={0.05}
        display={copy.night.health.value(percent(health))}
        onChange={onChange}
        slider
      />
      <p className="mt-2 text-center tabular-nums">{copy.night.health.value(percent(health))}</p>
      <Button variant="quiet" className="mt-2 w-full" onClick={() => onChange(HEALTH_PRESET)} disabled={Math.abs(health - HEALTH_PRESET) < 0.001}>
        {copy.night.health.preset}
      </Button>
    </Card>
  );
}

export function NightScreen({ audit, month, onChange, links, onRetrySun }: NightScreenProps): ReactNode {
  const quote = activeQuote(audit);
  const built = useMemo((): { view: NightView | null; failed: boolean } => {
    if (!quote) return { view: null, failed: false };
    try {
      return { view: buildNightView(nightInput(audit, quote, true), audit.sun, audit.dontKnow, month), failed: false };
    } catch (error) {
      console.error("night engine failed", error instanceof Error ? error.message : error);
      return { view: null, failed: true };
    }
  }, [audit, quote, month]);
  const view = built.view;
  const nameOf = useMemo(() => applianceNames(audit), [audit]);

  const bar = (
    <BottomBar>
      <ButtonLink href={links.compare} variant="secondary" className="flex-1 text-sm">
        {copy.night.bar.compare}
      </ButtonLink>
      <ButtonLink href={links.schedule} variant="secondary" className="flex-1 text-sm">
        {copy.night.bar.schedule}
      </ButtonLink>
      <ButtonLink href={links.how} variant="quiet" className="flex-1 text-sm">
        {copy.night.bar.how}
      </ButtonLink>
    </BottomBar>
  );

  if (built.failed) {
    return (
      <Card tone="fail">
        <p className="text-lg">{copy.night.engineError}</p>
      </Card>
    );
  }
  if (!quote || !view) {
    return (
      <Card>
        <p className="text-lg">{copy.night.noQuote}</p>
        <ButtonLink href={links.addQuote} className="mt-4">
          {copy.night.addQuote}
        </ButtonLink>
      </Card>
    );
  }
  if (view.outcome.kind === "no-outage") {
    return (
      <Card>
        <p className="text-lg">{copy.night.noOffHours}</p>
        <ButtonLink href={links.markHours} className="mt-4">
          {copy.night.markHours}
        </ButtonLink>
      </Card>
    );
  }
  if (view.outcome.kind === "no-battery") {
    return (
      <Card>
        <p className="text-lg">{copy.night.noBattery}</p>
        <ButtonLink href={links.addQuote} className="mt-4">
          {copy.night.addQuote}
        </ButtonLink>
      </Card>
    );
  }

  const result = view.outcome.result;
  const applied = audit.plan !== null && audit.plan.length > 0;
  return (
    <>
      <Headline result={result} view={view} />
      {result.trips ? <p className="mb-6 rounded-sm border border-fail p-4 text-lg text-fail">{copy.night.tripped}</p> : null}
      <Timeline result={result} nameOf={nameOf} />
      <div className="mt-8 grid gap-4">
        <PlanCard
          view={view}
          applied={applied}
          nameOf={nameOf}
          onApply={(plan) => onChange((a) => ({ ...a, plan: [...plan] }))}
          onUndo={() => onChange((a) => ({ ...a, plan: null }))}
        />
        <SurgeCard view={view} nameOf={nameOf} />
        <RefillCard view={view} placeName={audit.place?.name ?? ""} onRetrySun={onRetrySun} />
        <HealthCard health={audit.health} onChange={(health) => onChange((a) => ({ ...a, health }))} />
      </div>
      {bar}
    </>
  );
}

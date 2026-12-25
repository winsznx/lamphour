import { INVERTER_COMPRESSOR_START_MULTIPLIER, START_MULTIPLIER, SURGE_LIMIT_FACTOR, valueFor, type Assumption } from "./assumptions";
import { applianceWatts, isMotor, type Overrides } from "./load";
import { loadAt, STEP_MINUTES, steadyLimitWatts } from "./night";
import type { Appliance, NightInput, Outage, Scenario } from "./types";

export function startMultiplierAssumption(appliance: Appliance): Assumption | null {
  if (!isMotor(appliance.type)) return null;
  if (appliance.isInverterCompressor === true) return INVERTER_COMPRESSOR_START_MULTIPLIER;
  return START_MULTIPLIER[appliance.type] ?? null;
}

export function surgeLimitWatts(input: NightInput, scenario: Scenario): number | null {
  if (input.system.inverterSurgeWatts !== null) return input.system.inverterSurgeWatts;
  const steady = steadyLimitWatts(input.system, scenario, input.overrides ?? {});
  if (steady === null) return null;
  return steady * valueFor(SURGE_LIMIT_FACTOR, scenario, input.overrides?.[SURGE_LIMIT_FACTOR.id]);
}

export interface MotorStart {
  applianceId: string;
  /** Other appliances running at the worst moment. */
  othersRunning: readonly string[];
  /** Demand at the worst moment in watts, by scenario. */
  demand: { early: number; likely: number; late: number };
  /** The motor's own starting draw, likely case. */
  aloneWatts: number;
  limitWatts: number | null;
  /** Likely verdict. null when the inverter's limit isn't known. */
  starts: boolean | null;
  failsAlone: boolean;
}

export interface SurgeCheck {
  motors: readonly MotorStart[];
  /** The motor to show on the card: the first that fails, else the one with the highest demand. */
  worst: MotorStart | null;
  /** Everything on at once, full rating, every unit. */
  allOnWatts: number;
  steadyLimitWatts: number | null;
  carriesAll: boolean | null;
}

function demandAt(
  motor: Appliance,
  input: NightInput,
  outage: Outage,
  scenario: Scenario,
  overrides: Overrides,
): { watts: number; others: string[] } {
  const multiplier = startMultiplierAssumption(motor);
  const factor = multiplier ? valueFor(multiplier, scenario, overrides[multiplier.id]) : 1;
  const motorWatts = applianceWatts(motor, scenario, overrides);
  const plan = input.plan ?? [];
  let worst = { watts: 0, others: [] as string[] };
  for (let minute = 0; minute < outage.durationMinutes; minute += STEP_MINUTES) {
    const load = loadAt(input.appliances, outage.startMinute + minute, minute, plan, scenario, overrides);
    if (!load.running.includes(motor.id)) continue;
    const watts = load.peakWatts + (factor - 1) * motorWatts;
    if (watts > worst.watts) worst = { watts, others: load.running.filter((id) => id !== motor.id) };
  }
  return worst;
}

export function checkSurge(input: NightInput, outage: Outage): SurgeCheck {
  const overrides = input.overrides ?? {};
  const limit = surgeLimitWatts(input, "likely");
  const motors: MotorStart[] = [];

  for (const appliance of input.appliances) {
    if (!isMotor(appliance.type)) continue;
    const likely = demandAt(appliance, input, outage, "likely", overrides);
    if (likely.watts === 0) continue;
    const multiplier = startMultiplierAssumption(appliance);
    const aloneWatts = applianceWatts(appliance, "likely", overrides) * (multiplier ? valueFor(multiplier, "likely", overrides[multiplier.id]) : 1);
    motors.push({
      applianceId: appliance.id,
      othersRunning: likely.others,
      demand: {
        early: demandAt(appliance, input, outage, "early", overrides).watts,
        likely: likely.watts,
        late: demandAt(appliance, input, outage, "late", overrides).watts,
      },
      aloneWatts,
      limitWatts: limit,
      starts: limit === null ? null : likely.watts <= limit,
      failsAlone: limit !== null && aloneWatts > limit,
    });
  }

  const failing = motors.filter((m) => m.starts === false);
  const worst =
    failing[0] ?? motors.reduce<MotorStart | null>((top, m) => (top === null || m.demand.likely > top.demand.likely ? m : top), null);

  const allOnWatts = input.appliances.reduce((sum, a) => sum + applianceWatts(a, "likely", overrides) * a.quantity, 0);
  const steady = steadyLimitWatts(input.system, "likely", overrides);

  return {
    motors,
    worst,
    allOnWatts,
    steadyLimitWatts: steady,
    carriesAll: steady === null ? null : allOnWatts <= steady,
  };
}

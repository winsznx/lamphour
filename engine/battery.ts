export interface LeadAcidRating {
  capacityAh: number;
  ratedHour: number;
  peukertExponent: number;
}

export function ratedCurrentAmps(rating: LeadAcidRating): number {
  return rating.capacityAh / rating.ratedHour;
}

/**
 * Capacity available at a constant current, by Peukert's relation referenced to the rated hour:
 * runtime = H x (C / (I x H))^k, so capacity = I x runtime = C x (I_rated / I)^(k - 1).
 */
export function peukertCapacityAh(rating: LeadAcidRating, currentAmps: number): number {
  if (currentAmps <= 0) return rating.capacityAh;
  return rating.capacityAh * Math.pow(ratedCurrentAmps(rating) / currentAmps, rating.peukertExponent - 1);
}

export interface ConstantDischarge {
  rating: LeadAcidRating;
  currentAmps: number;
  depthOfDischarge: number;
  temperatureFactor: number;
  healthFactor: number;
  stepMinutes: number;
}

/** Minutes until the drawn charge reaches the depth-of-discharge floor, stepped like the night engine. */
export function constantDischargeMinutes(discharge: ConstantDischarge): number {
  const { rating, currentAmps, depthOfDischarge, temperatureFactor, healthFactor, stepMinutes } = discharge;
  if (currentAmps <= 0) return Number.POSITIVE_INFINITY;

  const effectiveAh = peukertCapacityAh(rating, currentAmps) * temperatureFactor * healthFactor;
  const fractionPerStep = (currentAmps * (stepMinutes / 60)) / effectiveAh;

  let drawn = 0;
  let minutes = 0;
  while (drawn + fractionPerStep < depthOfDischarge) {
    drawn += fractionPerStep;
    minutes += stepMinutes;
  }
  return minutes + ((depthOfDischarge - drawn) / fractionPerStep) * stepMinutes;
}

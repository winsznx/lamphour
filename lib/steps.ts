export const STEPS = ["appliances", "quote", "grid", "place"] as const;
export type Step = (typeof STEPS)[number];

export function isStep(value: unknown): value is Step {
  return typeof value === "string" && STEPS.some((s) => s === value);
}

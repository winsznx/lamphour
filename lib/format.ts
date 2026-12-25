/** "02:40" for a local minute of day, wrapping past midnight. */
export function clock(minuteOfDay: number): string {
  const m = ((Math.round(minuteOfDay) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** Rounds to the nearest 10 minutes, the precision the engine can honestly claim. */
export function roundedClock(minuteOfDay: number): string {
  return clock(Math.round(minuteOfDay / 10) * 10);
}

const whole = new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat("en-NG", { maximumFractionDigits: 1 });

/** Watts for a sentence: under 100 as is, above that to the nearest 10. */
export function watts(value: number): string {
  return whole.format(value < 100 ? value : Math.round(value / 10) * 10);
}

export function number(value: number): string {
  return Number.isInteger(value) ? whole.format(value) : oneDecimal.format(value);
}

export function percent(fraction: number): string {
  return whole.format(Math.round(Math.max(0, Math.min(1, fraction)) * 100));
}

export function kwh(value: number): string {
  return oneDecimal.format(Math.max(0.1, Math.round(value * 10) / 10));
}

export function naira(value: number): string {
  return `₦${whole.format(value)}`;
}

export function hoursText(value: number): string {
  return oneDecimal.format(Math.round(value * 2) / 2);
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export function monthName(month: number): string {
  return MONTHS[(month - 1 + 12) % 12] ?? "";
}

/** "the freezer and the second fan", "the TV, the fan and the iron". */
export function list(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items.at(-1) ?? ""}`;
}

export const NUMBER_WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
export function numberWord(n: number): string {
  return NUMBER_WORDS[n] ?? String(n);
}

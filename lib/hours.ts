/** Contiguous blocks of true hours on the 24-hour ring, as [start hour, end hour). End may pass 24. */
export function hourBlocks(hours: readonly boolean[]): [number, number][] {
  if (hours.every(Boolean)) return [[0, 24]];
  const start = hours.findIndex((on, h) => !on && hours[(h + 1) % 24]);
  if (start < 0) return [];
  const blocks: [number, number][] = [];
  for (let i = 1; i <= 24; i++) {
    const h = (start + i) % 24;
    if (!hours[h]) continue;
    const last = blocks.at(-1);
    const at = start + i;
    if (last && last[1] === at) last[1] = at + 1;
    else blocks.push([at, at + 1]);
  }
  return blocks.map(([a, b]) => [a % 24, b - (a - (a % 24))]);
}

export function both(a: readonly boolean[], b: readonly boolean[]): boolean[] {
  return Array.from({ length: 24 }, (_, h) => Boolean(a[h]) && Boolean(b[h]));
}

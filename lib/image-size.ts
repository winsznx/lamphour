const MAX_EDGE = 2000;
const MAX_VISUAL_TOKENS = 4784;
const TILE = 28;

function fits(width: number, height: number): boolean {
  return Math.ceil(width / TILE) * Math.ceil(height / TILE) <= MAX_VISUAL_TOKENS && width <= MAX_EDGE && height <= MAX_EDGE;
}

/** The largest size within a 2,000 px edge that the model reads without scaling it again. */
export function targetSize(width: number, height: number): { width: number; height: number } {
  if (fits(width, height)) return { width, height };
  const aspect = width / height;
  let lo = 1;
  let hi = Math.max(width, height);
  while (lo + 1 < hi) {
    const mid = Math.floor((lo + hi) / 2);
    const w = aspect >= 1 ? mid : Math.max(1, Math.round(mid * aspect));
    const h = aspect >= 1 ? Math.max(1, Math.round(mid / aspect)) : mid;
    if (fits(w, h)) lo = mid;
    else hi = mid;
  }
  return aspect >= 1 ? { width: lo, height: Math.max(1, Math.round(lo / aspect)) } : { width: Math.max(1, Math.round(lo * aspect)), height: lo };
}

interface Bucket {
  tokens: number;
  updated: number;
}

/**
 * A token bucket per client address, held in memory. Each function instance keeps its own buckets,
 * so this slows a single client down without promising an exact global limit.
 */
export function createRateLimiter(capacity: number, refillPerMinute: number) {
  const buckets = new Map<string, Bucket>();
  return function allow(key: string, now: number = Date.now()): boolean {
    const bucket = buckets.get(key) ?? { tokens: capacity, updated: now };
    const refilled = Math.min(capacity, bucket.tokens + ((now - bucket.updated) / 60_000) * refillPerMinute);
    if (buckets.size > 10_000) buckets.clear();
    if (refilled < 1) {
      buckets.set(key, { tokens: refilled, updated: now });
      return false;
    }
    buckets.set(key, { tokens: refilled - 1, updated: now });
    return true;
  };
}

export function clientKey(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "unknown";
}

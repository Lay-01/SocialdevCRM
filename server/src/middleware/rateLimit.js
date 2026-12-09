/**
 * Sliding-window rate limiter (in-memory, no external dependency).
 *
 * Uses a sliding window log (sorted timestamps per key) to avoid the
 * burst-at-boundary problem of fixed-window counters. Returns standard
 * X-RateLimit-* headers so clients can self-throttle.
 *
 * For multi-instance deployments, swap the in-memory Map for a Redis
 * sorted set (ZADD/ZREMRANGEBYSCORE/ZCARD) behind the same interface.
 */
export function rateLimit({ windowMs = 60_000, max = 30 } = {}) {
  // key -> array of request timestamps (sliding window log)
  const windows = new Map();

  return function rateLimitMiddleware(request, response, next) {
    const now = Date.now();
    const key = request.ip || request.connection?.remoteAddress || "unknown";

    let timestamps = windows.get(key);
    if (!timestamps) {
      timestamps = [];
      windows.set(key, timestamps);
    }

    // Evict entries outside the sliding window
    const windowStart = now - windowMs;
    while (timestamps.length > 0 && timestamps[0] <= windowStart) {
      timestamps.shift();
    }

    // Opportunistic cleanup of stale keys
    if (windows.size > 1_000) {
      for (const [storedKey, stored] of windows) {
        if (stored.length === 0 || stored[stored.length - 1] <= windowStart) {
          windows.delete(storedKey);
        }
      }
    }

    const remaining = Math.max(0, max - timestamps.length);
    const resetAt = timestamps.length > 0
      ? timestamps[0] + windowMs
      : now + windowMs;

    // Set standard rate-limit headers
    response.set("X-RateLimit-Limit", String(max));
    response.set("X-RateLimit-Remaining", String(remaining));
    response.set("X-RateLimit-Reset", String(Math.ceil(resetAt / 1000)));

    if (timestamps.length >= max) {
      const retryAfter = Math.ceil((resetAt - now) / 1000);
      response.set("Retry-After", String(retryAfter));
      return next(
        Object.assign(new Error("Too many requests — please slow down"), {
          statusCode: 429,
          code: "RATE_LIMITED",
        })
      );
    }

    timestamps.push(now);
    return next();
  };
}
type RateLimitEntry = {
  count: number;
  resetAt: number;
};

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export function createRateLimiter(maxRequests: number, windowMs: number) {
  const hits = new Map<string, RateLimitEntry>();

  return function isRateLimited(request: Request): boolean {
    const ip = getClientIp(request);
    const now = Date.now();
    const entry = hits.get(ip);

    if (!entry || now >= entry.resetAt) {
      if (hits.size > 1000) {
        for (const [key, value] of hits) {
          if (now >= value.resetAt) {
            hits.delete(key);
          }
        }
      }
      hits.set(ip, { count: 1, resetAt: now + windowMs });
      return false;
    }

    if (entry.count >= maxRequests) {
      return true;
    }

    entry.count += 1;
    return false;
  };
}

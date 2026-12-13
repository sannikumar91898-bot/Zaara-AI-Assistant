/**
 * Phase 14 — tiny per-IP rate limiter for send/test routes.
 * In-memory, per server instance (honest limit: serverless instances
 * each keep their own counter; this slows abuse, it is not a wall).
 * No user data stored — only a hashed-ish IP key + timestamps.
 */
const hits = new Map<string, number[]>();

export function rateLimited(req: Request, bucket: string, max = 10, windowMs = 60_000): boolean {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    hits.set(key, recent);
    return true;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) hits.clear();
  return false;
}

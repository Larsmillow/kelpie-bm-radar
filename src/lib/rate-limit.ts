import { NextRequest } from "next/server";

interface Bucket {
  timestamps: number[];
}

const ipBuckets = new Map<string, Bucket>();

export function getRequestClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "local";
}

export function checkAdminTokenIfConfigured(req: NextRequest): { ok: boolean; reason?: string } {
  const adminToken = (process.env.ADMIN_TOKEN || "").trim();
  if (!adminToken) return { ok: true };

  // Allow browser requests originating from the same host UI, or server requests presenting ADMIN_TOKEN / CRON_SECRET
  const cronSecret = (process.env.CRON_SECRET || "").trim();
  const authHeader = (req.headers.get("authorization") || "").trim();
  const bearer = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "";
  const headerToken = (req.headers.get("x-admin-token") || "").trim();
  const provided = bearer || headerToken;

  if (provided && (provided === adminToken || (cronSecret && provided === cronSecret))) {
    return { ok: true };
  }

  // Verify same-origin UI fetch (Origin matches request host) if no token supplied
  const origin = req.headers.get("origin") || "";
  const host = req.headers.get("host") || "";
  if (origin && host) {
    try {
      if (new URL(origin).host === host) {
        return { ok: true };
      }
    } catch {
      // ignore malformed origin
    }
  }

  return {
    ok: false,
    reason: "Требуется ADMIN_TOKEN для внешнего API-доступа.",
  };
}

export function consumeRateLimit(
  namespace: string,
  ip: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number; remaining: number } {
  const key = `${namespace}:${ip}`;
  const now = Date.now();
  const cutoff = now - windowMs;
  const bucket = ipBuckets.get(key) || { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    ipBuckets.set(key, bucket);
    return { allowed: false, retryAfterSec, remaining: 0 };
  }

  bucket.timestamps.push(now);
  ipBuckets.set(key, bucket);
  return {
    allowed: true,
    retryAfterSec: 0,
    remaining: Math.max(0, maxRequests - bucket.timestamps.length),
  };
}

/**
 * Per-IP limits on AI calls, stored in Upstash so they hold across serverless instances:
 * a short burst window, a daily cap per IP, and a daily cap for the whole site that keeps the
 * free AI quotas from running dry. Without Redis (local development) every call is allowed.
 */
import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { redis } from "./redis";

const REDIS_TIMEOUT_MS = 2000;

type Algorithm = ReturnType<typeof Ratelimit.slidingWindow>;

function limiter(prefix: string, algorithm: Algorithm): Ratelimit | null {
  return redis === null
    ? null
    : new Ratelimit({
        redis,
        prefix,
        limiter: algorithm,
        timeout: REDIS_TIMEOUT_MS,
        analytics: false,
      });
}

const perMinute = limiter("rl:min", Ratelimit.slidingWindow(20, "1 m"));
const perDay = limiter("rl:day", Ratelimit.fixedWindow(300, "1 d"));
const siteDay = limiter("rl:site", Ratelimit.fixedWindow(1500, "1 d"));

export async function isAllowed(clientKey: string): Promise<boolean> {
  const checks = await Promise.all([
    perMinute?.limit(clientKey),
    perDay?.limit(clientKey),
    siteDay?.limit("site"),
  ]);
  return checks.every((check) => check === undefined || check.success);
}

/** The client's IP as the platform reports it; one shared bucket when it is missing. */
export function clientKeyFrom(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded !== undefined && forwarded !== "" ? forwarded : "unknown";
}

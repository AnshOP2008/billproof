/** Fetches each missing exchange rate once and keeps it in IndexedDB, so reports work offline. */
import { fetchRate, type RateQuote } from "@/lib/fx/frankfurter";
import { rateKey } from "@/lib/pipeline/build-report";
import type { Result } from "@/lib/shared/result";
import { db } from "./db";

export interface RateRequestKey {
  readonly base: string;
  readonly quote: string;
  readonly date: string;
}

/** A failed fetch is not retried for a minute, so an offline report does not keep asking. */
const RETRY_AFTER_MS = 60_000;
const recentFailures = new Map<string, { at: number; error: string }>();

export async function ensureRate(request: RateRequestKey): Promise<Result<RateQuote>> {
  const key = rateKey(request.base, request.quote, request.date);
  const stored = await db.rates.get(key);
  if (stored !== undefined) {
    return { ok: true, value: stored.quote };
  }
  const failed = recentFailures.get(key);
  if (failed !== undefined && Date.now() - failed.at < RETRY_AFTER_MS) {
    return { ok: false, error: failed.error };
  }
  const result = await fetchRate(request);
  if (result.ok) {
    recentFailures.delete(key);
    await db.rates.put({ key, quote: result.value });
  } else {
    recentFailures.set(key, { at: Date.now(), error: result.error });
  }
  return result;
}

export async function ensureRates(requests: readonly RateRequestKey[]): Promise<void> {
  await Promise.all(requests.map(ensureRate));
}

export async function loadRates(): Promise<Map<string, RateQuote>> {
  const stored = await db.rates.toArray();
  return new Map(stored.map((entry) => [entry.key, entry.quote]));
}

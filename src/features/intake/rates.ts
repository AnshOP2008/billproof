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

export async function ensureRate(request: RateRequestKey): Promise<Result<RateQuote>> {
  const key = rateKey(request.base, request.quote, request.date);
  const stored = await db.rates.get(key);
  if (stored !== undefined) {
    return { ok: true, value: stored.quote };
  }
  const result = await fetchRate(request);
  if (result.ok) {
    await db.rates.put({ key, quote: result.value });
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

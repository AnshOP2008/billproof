/**
 * Historical exchange rates from the Frankfurter API (no key needed). The rate always comes
 * from the API for the receipt's own date; a model never supplies a rate.
 */
import { z } from "zod";
import { isIsoDate } from "../shared/dates";
import { failure, success, type Result } from "../shared/result";

const API_ROOT = "https://api.frankfurter.dev/v2";
const DEFAULT_TIMEOUT_MS = 8_000;

export interface RateRequest {
  readonly base: string;
  readonly quote: string;
  /** The receipt's date (ISO). */
  readonly date: string;
}

export interface RateQuote extends RateRequest {
  /** Exact decimal string, e.g. "106.1745". */
  readonly rate: string;
}

const rateResponseSchema = z.object({
  date: z.string().refine(isIsoDate),
  base: z.string().length(3),
  quote: z.string().length(3),
  rate: z.number().positive().finite(),
});

export function buildRateUrl({ base, quote, date }: RateRequest): string {
  return `${API_ROOT}/rate/${base}/${quote}?date=${date}`;
}

export function parseRateResponse(body: unknown): RateQuote | null {
  const parsed = rateResponseSchema.safeParse(body);
  if (!parsed.success) {
    return null;
  }
  return { ...parsed.data, rate: String(parsed.data.rate) };
}

/** A note for the report when the rate's date differs from the receipt's date. */
export function describeRateDate(
  receiptDate: string,
  rateDate: string,
  today: string,
): string | null {
  if (receiptDate === rateDate) {
    return null;
  }
  const isFutureReceipt = receiptDate > today;
  const reason = isFutureReceipt
    ? "the latest published rate"
    : "the nearest earlier date with a published rate";
  return `Rate from ${rateDate}, ${reason}`;
}

export interface FetchRateOptions {
  readonly fetcher?: typeof fetch;
  readonly timeoutMs?: number;
}

export async function fetchRate(
  request: RateRequest,
  { fetcher = fetch, timeoutMs = DEFAULT_TIMEOUT_MS }: FetchRateOptions = {},
): Promise<Result<RateQuote>> {
  if (request.base === request.quote) {
    return success({ ...request, rate: "1" });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetcher(buildRateUrl(request), { signal: controller.signal });
    if (!response.ok) {
      return failure(`Exchange-rate API answered ${response.status}`);
    }
    const quote = parseRateResponse(await response.json());
    return quote === null ? failure("Exchange-rate API sent an unexpected answer") : success(quote);
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown error";
    return failure(`Exchange-rate API unreachable: ${reason}`);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Runs AI providers in order until one succeeds. A rate limit, a timeout, a network error or an
 * answer that fails the schema all move on to the next provider; every failure is recorded so
 * the user can see which providers were tried and why.
 */
import { errorMessage, isRecord } from "../shared/guards";

export interface ProviderAttempt<T> {
  readonly name: string;
  readonly run: (signal: AbortSignal) => Promise<T>;
}

export interface ProviderFailure {
  readonly provider: string;
  readonly reason: string;
}

export type ChainResult<T> =
  | {
      readonly ok: true;
      readonly value: T;
      readonly provider: string;
      readonly failures: readonly ProviderFailure[];
    }
  | { readonly ok: false; readonly failures: readonly ProviderFailure[] };

export async function runWithFallback<T>(
  attempts: readonly ProviderAttempt<T>[],
  timeoutMs: number,
): Promise<ChainResult<T>> {
  const failures: ProviderFailure[] = [];
  for (const attempt of attempts) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const value = await attempt.run(controller.signal);
      return { ok: true, value, provider: attempt.name, failures };
    } catch (error) {
      const reason = controller.signal.aborted
        ? `timed out after ${timeoutMs} ms`
        : describe(error);
      failures.push({ provider: attempt.name, reason });
    } finally {
      clearTimeout(timer);
    }
  }
  return { ok: false, failures };
}

/** A short, key-free reason: the HTTP status when there is one, otherwise the error message. */
export function describe(error: unknown): string {
  if (isRecord(error) && typeof error.statusCode === "number") {
    return error.statusCode === 429
      ? "rate limited (429)"
      : `provider answered ${error.statusCode}`;
  }
  return errorMessage(error).slice(0, 160);
}

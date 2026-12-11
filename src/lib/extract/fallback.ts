/**
 * Runs AI providers in order until one succeeds. A rate limit, a timeout, a network error or an
 * answer that fails the schema all move on to the next provider; every failure is recorded so
 * the user can see which providers were tried and why.
 */
import { errorMessage, isRecord } from "../shared/guards";

export interface ProviderAttempt<T, Name extends string = string> {
  readonly name: Name;
  readonly run: (signal: AbortSignal) => Promise<T>;
}

export interface ProviderFailure {
  readonly provider: string;
  readonly reason: string;
}

export type ChainResult<T, Name extends string = string> =
  | {
      readonly ok: true;
      readonly value: T;
      readonly provider: Name;
      readonly failures: readonly ProviderFailure[];
    }
  | { readonly ok: false; readonly failures: readonly ProviderFailure[] };

export async function runWithFallback<T, Name extends string>(
  attempts: readonly ProviderAttempt<T, Name>[],
  timeoutMs: number,
): Promise<ChainResult<T, Name>> {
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

/** A short, key-free reason: the HTTP status and the provider's own error message if it sent one. */
export function describe(error: unknown): string {
  if (isRecord(error) && typeof error.statusCode === "number") {
    if (error.statusCode === 429) {
      return "rate limited (429)";
    }
    const message = providerMessage(error.responseBody);
    const status = `provider answered ${error.statusCode}`;
    return message === null ? status : `${status}: ${message}`;
  }
  return errorMessage(error).slice(0, MAX_REASON_LENGTH);
}

const MAX_REASON_LENGTH = 160;

/** The `error.message` of a JSON error body, as OpenAI-style and Google APIs send it. */
function providerMessage(body: unknown): string | null {
  if (typeof body !== "string") {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(body);
    const inner = isRecord(parsed) ? parsed.error : undefined;
    const message = isRecord(inner) ? inner.message : undefined;
    return typeof message === "string" ? message.slice(0, MAX_REASON_LENGTH) : null;
  } catch {
    return null;
  }
}

/**
 * The whole POST /api/extract flow with its outside world passed in, so it can be tested
 * without network, keys or a framework: rate limit → validate → verify the hash → cache →
 * provider chain → validate the model's answer → cache it.
 */
import { z } from "zod";
import { sha256Hex } from "../shared/sha256";
import {
  PROVIDER_NAMES,
  parseExtractRequest,
  type ExtractResponse,
  type ProviderName,
} from "./api";
import { runWithFallback, type ProviderAttempt } from "./fallback";
import { readingRequest } from "./hint";
import { extractionSchema, type Extraction } from "./schema";

export interface ReceiptReader {
  readonly name: ProviderName;
  /** `request` is the text sent with the image: the plain ask, plus the person's note if any. */
  readonly read: (
    image: Uint8Array,
    mediaType: string,
    signal: AbortSignal,
    request: string,
  ) => Promise<unknown>;
}

export interface ExtractCache {
  readonly get: (key: string) => Promise<unknown>;
  readonly set: (key: string, value: CachedReading) => Promise<void>;
}

export interface ExtractDependencies {
  readonly isAllowed: (clientKey: string) => Promise<boolean>;
  readonly cache: ExtractCache;
  readonly readers: readonly ReceiptReader[];
  readonly timeoutMs: number;
}

export interface ExtractOutcome {
  readonly status: number;
  readonly body: ExtractResponse;
}

const cachedEntrySchema = z.object({
  provider: z.enum(PROVIDER_NAMES),
  extraction: extractionSchema,
});
export type CachedReading = z.infer<typeof cachedEntrySchema>;

export async function handleExtract(
  form: FormData,
  clientKey: string,
  dependencies: ExtractDependencies,
): Promise<ExtractOutcome> {
  if (!(await dependencies.isAllowed(clientKey))) {
    return refuse(429, "Too many receipts at once. Wait a minute and try again.");
  }
  const request = parseExtractRequest(form);
  if (!request.ok) {
    return refuse(400, request.error);
  }
  const { image, mediaType, sha256, pass, avoidProvider, hint } = request.value;
  const bytes = await image.arrayBuffer();
  if ((await sha256Hex(bytes)) !== sha256) {
    return refuse(400, "The sha256 field does not match the image bytes");
  }
  // A read with a note is cached apart from one without, keyed by the note's own hash.
  const noteKey =
    hint === null ? "" : `:note:${await sha256Hex(new TextEncoder().encode(hint).buffer)}`;
  const cacheKey = `extract:v4:${pass}:${avoidProvider ?? "any"}:${sha256}${noteKey}`;
  const cached = await readCache(dependencies.cache, cacheKey);
  if (cached !== null) {
    return cached;
  }
  const readers = dependencies.readers.filter((reader) => reader.name !== avoidProvider);
  const attempts = readers.map((reader): ProviderAttempt<Extraction, ProviderName> => ({
    name: reader.name,
    run: async (signal) =>
      extractionSchema.parse(
        await reader.read(new Uint8Array(bytes), mediaType, signal, readingRequest(hint)),
      ),
  }));
  const result = await runWithFallback(attempts, dependencies.timeoutMs);
  if (!result.ok) {
    return {
      status: 502,
      body: {
        ok: false,
        error: "No AI provider could read this receipt",
        failures: [...result.failures],
      },
    };
  }
  const { provider } = result;
  await dependencies.cache
    .set(cacheKey, { provider, extraction: result.value })
    .catch(() => undefined);
  return {
    status: 200,
    body: {
      ok: true,
      extraction: result.value,
      provider,
      cached: false,
      failures: [...result.failures],
    },
  };
}

/** A cache outage or a stale entry in an old shape is a miss, never an error. */
async function readCache(cache: ExtractCache, key: string): Promise<ExtractOutcome | null> {
  const entry = cachedEntrySchema.safeParse(await cache.get(key).catch(() => null));
  if (!entry.success) {
    return null;
  }
  const { provider, extraction } = entry.data;
  return { status: 200, body: { ok: true, extraction, provider, cached: true, failures: [] } };
}

function refuse(status: number, error: string): ExtractOutcome {
  return { status, body: { ok: false, error, failures: [] } };
}

/** Calls POST /api/extract and checks the answer with the shared zod contract. */
import { extractResponseSchema, type ExtractResponse, type ProviderName } from "@/lib/extract/api";

export interface ExtractCall {
  readonly image: Blob;
  readonly sha256: string;
  readonly pass: "first" | "second";
  readonly avoidProvider?: ProviderName;
  /** The person's note for this read, sent only when they wrote one. */
  readonly hint?: string;
}

const CLIENT_TIMEOUT_MS = 70_000;

export async function requestExtraction(call: ExtractCall): Promise<ExtractResponse> {
  const form = new FormData();
  form.append("image", call.image);
  form.append("sha256", call.sha256);
  form.append("pass", call.pass);
  if (call.hint !== undefined && call.hint.trim() !== "") {
    form.append("hint", call.hint);
  }
  if (call.avoidProvider !== undefined) {
    form.append("avoidProvider", call.avoidProvider);
  }
  try {
    const response = await fetch("/api/extract", {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(CLIENT_TIMEOUT_MS),
    });
    const parsed = extractResponseSchema.safeParse(await response.json());
    return parsed.success
      ? parsed.data
      : {
          ok: false,
          error: `Unexpected answer from the server (${response.status})`,
          failures: [],
        };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "network error";
    return { ok: false, error: `Could not reach the server: ${reason}`, failures: [] };
  }
}

/** POST /api/extract: read one receipt image with the vision-model fallback chain. */
import { MAX_UPLOAD_BYTES } from "@/lib/extract/api";
import { handleExtract } from "@/lib/extract/handle-extract";
import { receiptReaders } from "@/server/ai/readers";
import { extractCache } from "@/server/extract-cache";
import { clientKeyFrom, isAllowed } from "@/server/rate-limit";

export const maxDuration = 60;

const PROVIDER_TIMEOUT_MS = 15_000;
/** Multipart framing adds a little to the image itself. */
const MAX_BODY_BYTES = MAX_UPLOAD_BYTES + 64 * 1024;

export async function POST(request: Request): Promise<Response> {
  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (declaredLength > MAX_BODY_BYTES) {
    return Response.json(
      { ok: false, error: "Upload is too large", failures: [] },
      { status: 413 },
    );
  }
  const form = await request.formData().catch(() => null);
  if (form === null) {
    return Response.json(
      { ok: false, error: "Send the receipt as multipart form data", failures: [] },
      { status: 400 },
    );
  }
  const outcome = await handleExtract(form, clientKeyFrom(request.headers), {
    isAllowed,
    cache: extractCache,
    readers: receiptReaders,
    timeoutMs: PROVIDER_TIMEOUT_MS,
  });
  return Response.json(outcome.body, { status: outcome.status });
}

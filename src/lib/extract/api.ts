/**
 * The contract of POST /api/extract, shared by the route and the browser so both sides check
 * the same shapes. The request is multipart form data: the compressed image travels as raw
 * bytes rather than base64, which keeps it under the hosting platform's 4.5 MB body limit.
 */
import { z } from "zod";
import { cleanHint, MAX_HINT_LENGTH } from "./hint";
import { failure, success, type Result } from "../shared/result";
import { extractionSchema } from "./schema";

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const PROVIDER_NAMES = ["gemini", "groq", "cloudflare", "openrouter"] as const;
export type ProviderName = (typeof PROVIDER_NAMES)[number];

/** How each provider's model is named to people, in step logs and exports. */
export const PROVIDER_LABELS: Readonly<Record<ProviderName, string>> = {
  gemini: "Gemini 3.1 Flash-Lite",
  groq: "Qwen 3.8 on Groq",
  cloudflare: "Qwen 3.8 on Cloudflare",
  openrouter: "Gemma 4 on OpenRouter",
};

const fieldsSchema = z.object({
  sha256: z.string().regex(/^[0-9a-f]{64}$/, "sha256 must be 64 lowercase hex characters"),
  pass: z.enum(["first", "second"]).default("first"),
  avoidProvider: z.enum(PROVIDER_NAMES).optional(),
  hint: z
    .string()
    .max(MAX_HINT_LENGTH * 2)
    .optional(),
});

export interface ExtractRequest {
  readonly image: Blob;
  readonly mediaType: (typeof ACCEPTED_IMAGE_TYPES)[number];
  readonly sha256: string;
  readonly pass: "first" | "second";
  readonly avoidProvider: ProviderName | undefined;
  /** The person's note for this read, cleaned; null when there is none. */
  readonly hint: string | null;
}

export function parseExtractRequest(form: FormData): Result<ExtractRequest> {
  const image = form.get("image");
  if (!(image instanceof Blob)) {
    return failure("Attach the receipt image as the 'image' field");
  }
  const mediaType = ACCEPTED_IMAGE_TYPES.find((type) => type === image.type);
  if (mediaType === undefined) {
    return failure(`Image type must be one of ${ACCEPTED_IMAGE_TYPES.join(", ")}`);
  }
  if (image.size === 0 || image.size > MAX_UPLOAD_BYTES) {
    return failure(`Image must be between 1 byte and ${MAX_UPLOAD_BYTES} bytes`);
  }
  const fields = fieldsSchema.safeParse({
    sha256: form.get("sha256"),
    pass: form.get("pass") ?? undefined,
    avoidProvider: form.get("avoidProvider") ?? undefined,
    hint: form.get("hint") ?? undefined,
  });
  if (!fields.success) {
    return failure(fields.error.issues.map((issue) => issue.message).join("; "));
  }
  const { sha256, pass, avoidProvider, hint } = fields.data;
  return success({ image, mediaType, sha256, pass, avoidProvider, hint: cleanHint(hint) });
}

export const failureSchema = z.object({ provider: z.string(), reason: z.string() });

export const extractResponseSchema = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    extraction: extractionSchema,
    provider: z.enum(PROVIDER_NAMES),
    cached: z.boolean(),
    failures: z.array(failureSchema),
  }),
  z.object({
    ok: z.literal(false),
    error: z.string(),
    failures: z.array(failureSchema),
  }),
]);

export type ExtractResponse = z.infer<typeof extractResponseSchema>;

/** POST /api/telegram/inbox: the paired browser collects one queued receipt file at a time. */
import { z } from "zod";
import { PAIR_CODE_PATTERN } from "./pairing";
import type { IncomingFile } from "./update";

export const inboxRequestSchema = z.object({ code: z.string().regex(PAIR_CODE_PATTERN) });

export const inboxResponseSchema = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    paired: z.boolean(),
    file: z.object({ name: z.string(), mimeType: z.string(), base64: z.string() }).nullable(),
    waiting: z.number().int().nonnegative(),
  }),
  z.object({ ok: z.literal(false), error: z.string() }),
]);
export type InboxResponse = z.infer<typeof inboxResponseSchema>;

export interface InboxDependencies {
  readonly status: (code: string) => Promise<"pending" | "paired" | "unknown">;
  readonly takeFile: (code: string) => Promise<{ file: IncomingFile | null; waiting: number }>;
  readonly download: (fileId: string) => Promise<Uint8Array>;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

export async function handleInbox(
  body: unknown,
  dependencies: InboxDependencies,
): Promise<{ status: number; body: InboxResponse }> {
  const parsed = inboxRequestSchema.safeParse(body);
  if (!parsed.success) {
    return { status: 400, body: { ok: false, error: "Not a pairing code" } };
  }
  const { code } = parsed.data;
  const status = await dependencies.status(code);
  if (status === "unknown") {
    return { status: 404, body: { ok: false, error: "This pairing has expired. Connect again." } };
  }
  if (status === "pending") {
    return { status: 200, body: { ok: true, paired: false, file: null, waiting: 0 } };
  }
  const { file, waiting } = await dependencies.takeFile(code);
  if (file === null) {
    return { status: 200, body: { ok: true, paired: true, file: null, waiting } };
  }
  const bytes = await dependencies.download(file.fileId);
  return {
    status: 200,
    body: {
      ok: true,
      paired: true,
      file: { name: file.name, mimeType: file.mimeType, base64: toBase64(bytes) },
      waiting,
    },
  };
}

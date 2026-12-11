/** The small part of a Telegram update the bot reads, checked with zod; everything else is ignored. */
import { z } from "zod";

/** Telegram lets bots download files up to 20 MB; receipts are far smaller, so cap lower. */
export const MAX_TELEGRAM_FILE_BYTES = 3 * 1024 * 1024;

const photoSizeSchema = z.object({
  file_id: z.string().min(1),
  width: z.number(),
  file_size: z.number().optional(),
});

const messageSchema = z.object({
  chat: z.object({ id: z.number() }),
  text: z.string().optional(),
  photo: z.array(photoSizeSchema).optional(),
  document: z
    .object({
      file_id: z.string().min(1),
      file_name: z.string().optional(),
      mime_type: z.string().optional(),
      file_size: z.number().optional(),
    })
    .optional(),
});

export const telegramUpdateSchema = z.object({
  update_id: z.number(),
  message: messageSchema.optional(),
});

export type TelegramMessage = z.infer<typeof messageSchema>;

export interface IncomingFile {
  readonly fileId: string;
  readonly name: string;
  readonly mimeType: string;
}

const ACCEPTED_DOCUMENTS = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);

export type FilePick =
  | { readonly kind: "file"; readonly file: IncomingFile }
  | { readonly kind: "too_large" }
  | { readonly kind: "unsupported" }
  | { readonly kind: "none" };

/** The largest photo size within the cap, or an image/PDF sent as a document. */
export function pickFile(message: TelegramMessage, updateId: number): FilePick {
  if (message.photo !== undefined && message.photo.length > 0) {
    const fitting = message.photo
      .filter((size) => (size.file_size ?? 0) <= MAX_TELEGRAM_FILE_BYTES)
      .sort((a, b) => b.width - a.width);
    const best = fitting[0];
    return best === undefined
      ? { kind: "too_large" }
      : {
          kind: "file",
          file: { fileId: best.file_id, name: `telegram-${updateId}.jpg`, mimeType: "image/jpeg" },
        };
  }
  const document = message.document;
  if (document === undefined) {
    return { kind: "none" };
  }
  const mimeType = document.mime_type ?? "";
  if (!ACCEPTED_DOCUMENTS.has(mimeType)) {
    return { kind: "unsupported" };
  }
  if ((document.file_size ?? 0) > MAX_TELEGRAM_FILE_BYTES) {
    return { kind: "too_large" };
  }
  return {
    kind: "file",
    file: {
      fileId: document.file_id,
      name: (document.file_name ?? `telegram-${updateId}`).slice(0, 80),
      mimeType,
    },
  };
}

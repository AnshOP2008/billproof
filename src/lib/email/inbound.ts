/**
 * Receipts by email: CloudMailin turns each email sent to our address into a JSON POST. The
 * pairing code travels in the address ("box+CODE@cloudmailin.net") or the subject; photo and
 * PDF attachments are queued for the paired browser, which reads them like any upload.
 */
import { z } from "zod";
import { PAIR_CODE_PATTERN } from "../telegram/pairing";

/** Kinds the app can read; anything else in the email (signatures, calendar files) is skipped. */
const RECEIPT_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
export const MAX_EMAIL_FILES = 10;

const attachmentSchema = z.object({
  file_name: z.string().nullish(),
  content_type: z.string(),
  content: z.string().nullish(),
});

/** Only the parts of CloudMailin's "JSON - Normalized" body that we use. */
export const inboundEmailSchema = z.object({
  envelope: z.object({ to: z.string() }),
  headers: z.object({ subject: z.union([z.string(), z.array(z.string())]).nullish() }).nullish(),
  attachments: z.array(attachmentSchema).nullish(),
});

export interface EmailFile {
  readonly name: string;
  readonly mimeType: string;
  readonly base64: string;
}

export interface InboundEmail {
  readonly code: string | null;
  readonly files: readonly EmailFile[];
}

const CODE_IN_TEXT = /\b([A-HJKMNP-Z2-9]{6})\b/;

/** The code after "+" in the address, else a code-shaped word in the subject. */
export function pairCodeFrom(to: string, subject: string): string | null {
  const local = to.split("@")[0] ?? "";
  const tag = local.includes("+") ? local.slice(local.indexOf("+") + 1).toUpperCase() : "";
  if (PAIR_CODE_PATTERN.test(tag)) {
    return tag;
  }
  return CODE_IN_TEXT.exec(subject.toUpperCase())?.[1] ?? null;
}

export function parseInboundEmail(body: unknown): InboundEmail | null {
  const parsed = inboundEmailSchema.safeParse(body);
  if (!parsed.success) {
    return null;
  }
  const { envelope, headers, attachments } = parsed.data;
  const subjectField = headers?.subject ?? "";
  const subject = Array.isArray(subjectField) ? subjectField.join(" ") : subjectField;
  const files = (attachments ?? [])
    .filter((file) => RECEIPT_TYPES.has(file.content_type.toLowerCase()))
    .flatMap((file, index): EmailFile[] =>
      typeof file.content === "string" && file.content !== ""
        ? [
            {
              name: file.file_name ?? `email-receipt-${index + 1}`,
              mimeType: file.content_type.toLowerCase(),
              base64: file.content,
            },
          ]
        : [],
    )
    .slice(0, MAX_EMAIL_FILES);
  return { code: pairCodeFrom(envelope.to, subject), files };
}

/** CloudMailin sends the header we set on the address: "Bearer <secret>" (Basic also accepted). */
export function secretFromAuthorization(header: string | null): string | null {
  if (header === null) {
    return null;
  }
  const [scheme, value] = header.trim().split(/\s+/, 2);
  if (value === undefined) {
    return null;
  }
  if (scheme?.toLowerCase() === "bearer") {
    return value;
  }
  if (scheme?.toLowerCase() === "basic") {
    const decoded = atob(value);
    return decoded.slice(decoded.indexOf(":") + 1);
  }
  return null;
}

const MAIL_PREFIX = "mail:";

/**
 * The inbox hands out Telegram and email files from one queue: an id "mail:<uuid>" is read from
 * the stored email bytes, any other id is downloaded from Telegram.
 */
export function downloadAny(
  takeEmailBytes: (id: string) => Promise<string | null>,
  fromTelegram: (fileId: string) => Promise<Uint8Array>,
): (fileId: string) => Promise<Uint8Array> {
  return async (fileId) => {
    if (!fileId.startsWith(MAIL_PREFIX)) {
      return fromTelegram(fileId);
    }
    const base64 = await takeEmailBytes(fileId.slice(MAIL_PREFIX.length));
    if (base64 === null) {
      throw new Error("The emailed file has expired");
    }
    return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  };
}

/** The address to email for one pairing: "box+CODE@host"; null when email is not set up. */
export function pairedAddress(inbox: string | undefined, code: string): string | null {
  if (inbox === undefined || !inbox.includes("@")) {
    return null;
  }
  const at = inbox.indexOf("@");
  return `${inbox.slice(0, at)}+${code}${inbox.slice(at)}`;
}

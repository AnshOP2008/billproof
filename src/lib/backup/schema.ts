/**
 * The backup file: every receipt, its image, the exchange rates and the settings, so a report
 * can move to another browser or survive clearing site data. A backup is untrusted input when
 * restored, so every record is checked against the same shapes the app stores.
 */
import { z } from "zod";
import { PROVIDER_NAMES } from "../extract/api";
import type { ReceiptRecord } from "../pipeline/record";
import { STEP_IDS } from "../pipeline/record";
import { REVIEWED_FIELDS } from "../receipt/types";

export const BACKUP_VERSION = 1;
export const MAX_BACKUP_RECEIPTS = 2000;
const MAX_TEXT = 2000;

const text = z.string().max(MAX_TEXT);
const nullableText = text.nullable();
const levelSchema = z.enum(["high", "medium", "low"]);
const legibilitySchema = z.enum(["clear", "partial", "unreadable"]);
const reviewedField = z.enum(REVIEWED_FIELDS);

const readFieldSchema = z.object({
  value: nullableText,
  printed: nullableText,
  legibility: legibilitySchema,
  formatValid: z.boolean(),
});

const perField = <T extends z.ZodType>(schema: T) =>
  z.object({
    merchant: schema,
    date: schema,
    currency: schema,
    total: schema,
    tax: schema,
    category: schema,
  });

const readSchema = z.object({
  isReceipt: z.boolean(),
  language: nullableText,
  fields: perField(readFieldSchema),
  subtotal: nullableText,
  tip: nullableText,
  discount: nullableText,
  lineItems: z
    .array(
      z.object({
        description: text,
        quantity: nullableText,
        unitPrice: nullableText,
        amount: nullableText,
      }),
    )
    .max(200),
});

const confidenceSchema = z.object({ level: levelSchema, reasons: z.array(text).max(20) });

const totalsSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("match"), explanation: text }),
  z.object({ status: z.literal("not_checkable"), explanation: text }),
  z.object({
    status: z.literal("mismatch"),
    expected: text,
    difference: text,
    explanation: text,
  }),
]);

const qualitySchema = z.object({
  verdict: z.enum(["ok", "blurry", "low_contrast", "too_small"]),
  blurScore: z.number(),
  contrast: z.number(),
  reason: text,
});

const stepSchema = z.object({
  id: z.enum(STEP_IDS),
  status: z.enum(["pending", "running", "done", "warning", "failed", "skipped"]),
  detail: text,
});

export const receiptRecordSchema = z.object({
  id: z.string().min(1).max(100),
  fileName: text,
  page: z.number().int().positive().nullable(),
  addedAt: text,
  sha256: text,
  imageHash: nullableText,
  quality: qualitySchema.nullable(),
  read: readSchema.nullable(),
  provider: z.enum(PROVIDER_NAMES).nullable(),
  verification: z.object({ fields: perField(confidenceSchema), totals: totalsSchema }).nullable(),
  corrections: z.partialRecord(reviewedField, text),
  confirmed: z.array(reviewedField),
  steps: z.array(stepSchema).max(STEP_IDS.length),
  paidBy: nullableText,
  sharedBy: z.array(text).max(50),
  keepDespiteDuplicate: z.boolean(),
  declared: z.literal(true).exactOptional(),
  remembered: z.array(reviewedField).exactOptional(),
  pdfId: text.exactOptional(),
  joinedPages: z.array(z.number().int().positive()).max(10).exactOptional(),
  charged: z.object({ amount: text, currency: z.string().length(3) }).exactOptional(),
  attendees: z.array(text).max(30).exactOptional(),
  provenance: z.array(text).max(5).exactOptional(),
  mileage: z.object({ distance: text, unit: z.enum(["km", "mi"]), rate: text }).exactOptional(),
  billableTo: z.string().trim().min(1).max(60).exactOptional(),
  perDiem: z
    .object({ first: text, last: text, days: z.number().int().min(1).max(366), rate: text })
    .exactOptional(),
}) satisfies z.ZodType<ReceiptRecord>;

export const backupSchema = z.object({
  app: z.literal("BillProof"),
  version: z.literal(BACKUP_VERSION),
  exportedAt: text,
  receipts: z.array(receiptRecordSchema).max(MAX_BACKUP_RECEIPTS),
  images: z
    .array(
      z.object({
        id: z.string().min(1).max(100),
        dataUrl: z.string().startsWith("data:image/jpeg;base64,"),
      }),
    )
    .max(MAX_BACKUP_RECEIPTS),
  rates: z.array(
    z.object({
      key: text,
      quote: z.object({ base: text, quote: text, date: text, rate: text }),
    }),
  ),
  settings: z.array(z.object({ key: text, value: z.string().max(200_000) })),
});

export type Backup = z.infer<typeof backupSchema>;

/** Receipts from the backup that are not here yet; existing ones are never overwritten. */
export function receiptsToRestore(
  backup: Backup,
  existingIds: ReadonlySet<string>,
): readonly ReceiptRecord[] {
  return backup.receipts.filter((record) => !existingIds.has(record.id));
}

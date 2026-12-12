/**
 * The reply a phone gets once its receipt is read: after the browser has read and checked a
 * receipt sent to the bot, it posts a short structured summary, and the server writes the
 * message itself (no free text from the browser reaches the chat) to the chat that holds the
 * pairing code.
 */
import { z } from "zod";
import { toMoneyString } from "../money/money";
import type { ReceiptRecord } from "../pipeline/record";
import { isCountable, type ReportRow } from "../report/totals";
import { isIsoDate } from "../shared/dates";
import { PAIR_CODE_PATTERN } from "./pairing";

/** Names the bot gives files it receives (update.ts). */
export const TELEGRAM_FILE = /^telegram-\d+/;

const line = (max: number) =>
  z
    .string()
    .max(max)
    .transform((text) => text.replace(/\s+/g, " ").trim());

export const resultRequestSchema = z.object({
  code: z.string().regex(PAIR_CODE_PATTERN),
  merchant: line(80).nullable(),
  date: z.string().refine(isIsoDate).nullable(),
  amount: z
    .string()
    .regex(/^\d{1,12}(\.\d{1,4})?$/)
    .nullable(),
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .nullable(),
  counted: z.boolean(),
  note: line(160).nullable(),
});
export type ResultRequest = z.infer<typeof resultRequestSchema>;
export type ResultSummary = Omit<ResultRequest, "code">;

/** What to tell the phone about one finished receipt. */
export function summaryFor(
  record: ReceiptRecord,
  row: ReportRow | undefined,
  reportCurrency: string,
): ResultSummary {
  const counted = row !== undefined && isCountable(row);
  const stopped = record.steps.find((step) => step.status === "failed")?.detail ?? null;
  const note = counted
    ? null
    : (row?.exclusionReason ?? row?.flags[0] ?? stopped ?? "A field needs your confirmation");
  return {
    merchant: row?.merchant ?? null,
    date: row?.date ?? null,
    amount: counted ? toMoneyString(row.convertedTotal, reportCurrency) : null,
    currency: counted ? reportCurrency : null,
    counted,
    note,
  };
}

export function formatReply(summary: ResultSummary): string {
  const parts = [summary.merchant, summary.date].filter((part) => part !== null);
  const what = parts.length > 0 ? parts.join(", ") : "your receipt";
  if (summary.counted && summary.amount !== null && summary.currency !== null) {
    return `Read and counted: ${what}, ${summary.amount} ${summary.currency}.`;
  }
  const raw = summary.note ?? "A field needs your confirmation";
  const note = raw.endsWith(".") ? raw.slice(0, -1) : raw;
  return `Needs a look in the app: ${what}. ${note}.`;
}

export interface ResultDependencies {
  readonly chatForCode: (code: string) => Promise<number | null>;
  readonly reply: (chatId: number, text: string) => Promise<void>;
}

export async function handleResult(
  body: unknown,
  dependencies: ResultDependencies,
): Promise<{ status: number; body: { ok: boolean } }> {
  const parsed = resultRequestSchema.safeParse(body);
  if (!parsed.success) {
    return { status: 400, body: { ok: false } };
  }
  const { code, ...summary } = parsed.data;
  const chatId = await dependencies.chatForCode(code);
  if (chatId === null) {
    return { status: 404, body: { ok: false } };
  }
  await dependencies.reply(chatId, formatReply(summary));
  return { status: 200, body: { ok: true } };
}

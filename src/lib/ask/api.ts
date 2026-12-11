/**
 * The contract of POST /api/ask. The browser sends the question with a compact copy of the
 * report rows; the server keeps nothing. Limits keep one request small and cheap.
 */
import { z } from "zod";
import { failureSchema, PROVIDER_NAMES, type ProviderName } from "../extract/api";
import { CATEGORIES } from "../receipt/types";

export const MAX_QUESTION_LENGTH = 300;
export const MAX_ASK_ROWS = 500;

const shortText = z.string().max(120);
const amountText = z.string().regex(/^-?\d+(\.\d+)?$/);

export const askRowSchema = z.object({
  id: z.string().min(1).max(64),
  merchant: shortText.nullable(),
  date: z.iso.date().nullable(),
  category: z.enum(CATEGORIES).nullable(),
  /** In the report currency; null when it could not be converted. */
  amount: amountText.nullable(),
  originalAmount: amountText.nullable(),
  originalCurrency: z.string().length(3).nullable(),
  counted: z.boolean(),
  paidBy: shortText.nullable(),
});
export type AskRow = z.infer<typeof askRowSchema>;

export const askRequestSchema = z.object({
  question: z.string().trim().min(1).max(MAX_QUESTION_LENGTH),
  currency: z.string().length(3),
  /** The asker's calendar date, so "this month" means their month. */
  today: z.iso.date(),
  rows: z.array(askRowSchema).max(MAX_ASK_ROWS),
});
export type AskRequest = z.infer<typeof askRequestSchema>;

/** How each provider's question-answering model is named to people. */
export const QUESTION_MODEL_LABELS: Readonly<Partial<Record<ProviderName, string>>> = {
  groq: "GPT-OSS 120B on Groq",
  gemini: "Gemini 3.1 Flash-Lite",
};

export const toolUseSchema = z.object({ name: z.string(), summary: z.string() });
export type ToolUse = z.infer<typeof toolUseSchema>;

export const checkedAnswerSchema = z.object({
  text: z.string(),
  receiptIds: z.array(z.string()),
  answerable: z.boolean(),
  /** Numbers in the answer that no tool returned: shown as a warning, never hidden. */
  unverifiedNumbers: z.array(z.string()),
});
export type CheckedAnswer = z.infer<typeof checkedAnswerSchema>;

export const askResponseSchema = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    answer: checkedAnswerSchema,
    provider: z.enum(PROVIDER_NAMES),
    tools: z.array(toolUseSchema),
    /** Providers tried before the one that answered, and why each failed. */
    failures: z.array(failureSchema),
  }),
  z.object({ ok: z.literal(false), error: z.string() }),
]);
export type AskResponse = z.infer<typeof askResponseSchema>;

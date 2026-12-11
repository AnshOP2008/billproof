/**
 * The shape a vision model must return for one receipt. Every value is nullable ("if you cannot
 * read it, return null") and amounts come back as the exact printed text, so the model never
 * does arithmetic or reformats a number: code parses them with parseAmount.
 */
import { z } from "zod";

const MAX_TEXT = 120;
const MAX_PRINTED = 40;
const MAX_LINE_ITEMS = 60;

export const legibilitySchema = z
  .enum(["clear", "partial", "unreadable"])
  .describe("How clearly the value can be seen on the image");

const textField = (description: string, maxLength: number) =>
  z.object({
    text: z.string().max(maxLength).nullable().describe(description),
    legibility: legibilitySchema,
  });

const printedAmount = z
  .string()
  .max(MAX_PRINTED)
  .nullable()
  .describe("The amount exactly as printed, digits and separators only, no symbol; null if absent");

export const lineItemSchema = z.object({
  description: z.string().max(MAX_TEXT),
  quantity: z.string().max(MAX_PRINTED).nullable(),
  unitPrice: printedAmount,
  amount: printedAmount,
});

export const extractionSchema = z.object({
  isReceipt: z.boolean().describe("False if the image is not a receipt, invoice or order summary"),
  merchant: textField("Business name as printed", MAX_TEXT),
  date: textField("Purchase date as YYYY-MM-DD; null if not printed", MAX_PRINTED),
  printedDate: z.string().max(MAX_PRINTED).nullable().describe("The date exactly as printed"),
  currency: textField("ISO 4217 code such as INR, EUR, JPY or USD", 3),
  total: textField("Grand total exactly as printed, no symbol", MAX_PRINTED),
  tax: textField("Total tax (VAT, GST, MwSt, 消費税) exactly as printed", MAX_PRINTED),
  subtotal: printedAmount,
  tip: printedAmount,
  discount: printedAmount,
  category: textField(
    "One of: travel, local_transport, lodging, meals, entertainment, office, other",
    20,
  ),
  language: z.string().max(20).nullable().describe("Main language of the receipt, e.g. German"),
  lineItems: z.array(lineItemSchema).max(MAX_LINE_ITEMS),
});

export type Extraction = z.infer<typeof extractionSchema>;
export type ExtractedTextField = Extraction["merchant"];

export const EXTRACTION_INSTRUCTIONS = [
  "You read one receipt image and return its fields as JSON.",
  "Never guess. If a value is not printed or you cannot read it, return null and mark it unreadable.",
  "Copy amounts exactly as printed (for example 1.234,56 or 2,45,000.00). Do not add, convert or round.",
  "Give the date as YYYY-MM-DD only when the printed day, month and year are unambiguous.",
  "Infer the currency from the symbol, the country or the language only when it is clear.",
  "Pick the category from the allowed list based on what was bought.",
].join("\n");

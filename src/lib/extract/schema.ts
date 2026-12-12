/**
 * The shape a vision model must return for one receipt. Every value is nullable ("if you cannot
 * read it, return null") and amounts come back as the exact printed text, so the model never
 * does arithmetic or reformats a number: code parses them with parseAmount.
 */
import { z } from "zod";
import { CATEGORIES } from "../receipt/types";

/**
 * Size limits are checked after the reply arrives rather than sent to the model: Gemini rejects
 * schemas whose length constraints make its constrained decoder too large.
 */
const MAX_TEXT = 120;
const MAX_LINE_ITEMS = 60;

export const legibilitySchema = z
  .enum(["clear", "partial", "unreadable"])
  .describe("How clearly the value can be seen on the image");

/**
 * How to choose a category. Some models weigh the prompt far more than schema descriptions
 * (the eval found taxis filed under travel), so the same text goes in both places.
 */
export const CATEGORY_GUIDE = [
  "travel: flights, long-distance trains and long-distance buses only",
  "local_transport: taxis, cabs, rideshare, metro, local buses, parking and tolls (never travel)",
  "lodging: hotels and other stays",
  "meals: any food or drink, including coffee, snacks and convenience-store food",
  "entertainment: shows, museums, events",
  "office: stationery, printing, supplies",
  "other: only when none of the above fits, such as pharmacy items",
].join("; ");

const textField = (description: string) =>
  z.object({ text: z.string().nullable().describe(description), legibility: legibilitySchema });

const printedAmount = z
  .string()
  .nullable()
  .describe("The amount exactly as printed, digits and separators only, no symbol; null if absent");

export const lineItemSchema = z.object({
  description: z.string(),
  quantity: z.string().nullable(),
  unitPrice: printedAmount,
  amount: printedAmount,
});

export const extractionSchema = z
  .object({
    isReceipt: z.boolean().describe("False if the image is not a receipt, invoice or order"),
    merchant: textField(
      "Business name as printed: the shop, restaurant or brand customers see, not the legal operator",
    ),
    date: textField("Purchase date as YYYY-MM-DD in the Gregorian calendar; null if not printed"),
    printedDate: z.string().nullable().describe("The date exactly as printed"),
    currency: textField("ISO 4217 code such as INR, EUR, JPY or USD"),
    total: textField("Grand total exactly as printed, no symbol"),
    tax: textField("Total tax (VAT, GST, MwSt, 消費税) exactly as printed"),
    subtotal: printedAmount,
    tip: printedAmount.describe(
      "Tip, gratuity or service charge added on top, exactly as printed; null if absent",
    ),
    discount: printedAmount,
    category: z.object({
      text: z.enum(CATEGORIES).nullable().describe(`What was bought. ${CATEGORY_GUIDE}`),
      legibility: legibilitySchema,
    }),
    language: z.string().nullable().describe("Main language of the receipt, e.g. German"),
    lineItems: z.array(lineItemSchema),
  })
  .refine((reply) => reply.lineItems.length <= MAX_LINE_ITEMS, "Too many line items")
  .refine((reply) => longestText(reply) <= MAX_TEXT, "A text value is implausibly long");

function longestText(value: unknown): number {
  if (typeof value === "string") {
    return value.length;
  }
  if (Array.isArray(value)) {
    return Math.max(0, ...value.map(longestText));
  }
  if (typeof value === "object" && value !== null) {
    return Math.max(0, ...Object.values(value).map(longestText));
  }
  return 0;
}

export type Extraction = z.infer<typeof extractionSchema>;
export type ExtractedTextField = Extraction["merchant"] | Extraction["category"];

export const EXTRACTION_INSTRUCTIONS = [
  "You read one receipt image and return its fields as JSON.",
  "Never guess. If a value is not printed or you cannot read it, return null and mark it unreadable.",
  "Copy amounts exactly as printed (for example 1.234,56 or 2,45,000.00). Do not add, convert or round.",
  "Give the date as YYYY-MM-DD only when the printed day, month and year are unambiguous.",
  "If two dates are printed (a local calendar and the Gregorian one), give the Gregorian date.",
  "Infer the currency from the symbol, or from the city or country in the address when it is clear (Kathmandu means NPR). Mark an inferred currency as partial.",
  "A service charge is a tip: put it in tip, not in the line items.",
  `Pick the category from what was bought. ${CATEGORY_GUIDE}.`,
].join("\n");

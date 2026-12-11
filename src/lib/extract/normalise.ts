/**
 * Turns a model's raw reading into checked domain values. Amounts are parsed from the printed
 * text by code, dates and currency codes are validated, and anything that fails keeps its raw
 * text but is marked as an impossible format, so confidence drops to Low and totals skip it.
 */
import { isCurrencyCode, parseAmount } from "../money/money";
import { isIsoDate } from "../shared/dates";
import { CATEGORIES, type Category, type Legibility, type LineItem } from "../receipt/types";
import type { ReviewedField } from "../receipt/types";
import type { ExtractedTextField, Extraction } from "./schema";

export interface ReadField {
  /** The checked value: a decimal string, ISO date, ISO currency code, category or name. */
  readonly value: string | null;
  /** What the model says was printed, kept for the OCR cross-check and for the reviewer. */
  readonly printed: string | null;
  readonly legibility: Legibility;
  readonly formatValid: boolean;
}

export interface ReadReceipt {
  readonly isReceipt: boolean;
  readonly language: string | null;
  readonly fields: Readonly<Record<ReviewedField, ReadField>>;
  readonly subtotal: string | null;
  readonly tip: string | null;
  readonly discount: string | null;
  readonly lineItems: readonly LineItem[];
}

type Validator = (text: string) => string | null;

export function normaliseExtraction(extraction: Extraction, today: string): ReadReceipt {
  return {
    isReceipt: extraction.isReceipt,
    language: cleanText(extraction.language),
    fields: {
      merchant: readField(extraction.merchant, null, validMerchant),
      date: readField(extraction.date, extraction.printedDate, (text) => validDate(text, today)),
      currency: readField(extraction.currency, null, validCurrency),
      total: readField(extraction.total, extraction.total.text, validAmount),
      tax: readField(extraction.tax, extraction.tax.text, validAmount),
      category: readField(extraction.category, null, validCategory),
    },
    subtotal: amountOrNull(extraction.subtotal),
    tip: amountOrNull(extraction.tip),
    discount: amountOrNull(extraction.discount),
    lineItems: extraction.lineItems.map((item) => ({
      description: item.description.trim(),
      quantity: amountOrNull(item.quantity),
      unitPrice: amountOrNull(item.unitPrice),
      amount: amountOrNull(item.amount),
    })),
  };
}

function readField(
  field: ExtractedTextField,
  printed: string | null,
  validate: Validator,
): ReadField {
  const text = cleanText(field.text);
  if (text === null) {
    return {
      value: null,
      printed: cleanText(printed),
      legibility: field.legibility,
      formatValid: true,
    };
  }
  const checked = validate(text);
  return {
    value: checked ?? text,
    printed: cleanText(printed) ?? text,
    legibility: field.legibility,
    formatValid: checked !== null,
  };
}

function cleanText(text: string | null): string | null {
  const trimmed = text?.trim() ?? "";
  return trimmed === "" ? null : trimmed;
}

function validMerchant(text: string): string | null {
  return /\p{L}/u.test(text) ? text : null;
}

export function validDate(text: string, today: string): string | null {
  return isIsoDate(text) && text <= today ? text : null;
}

export function validCurrency(text: string): string | null {
  const code = text.toUpperCase();
  return isCurrencyCode(code) ? code : null;
}

export function validAmount(text: string): string | null {
  const amount = parseAmount(text);
  return amount === null || amount.isNegative() ? null : amount.toString();
}

export function validCategory(text: string): Category | null {
  const lower = text.toLowerCase();
  return CATEGORIES.find((category) => category === lower) ?? null;
}

function amountOrNull(text: string | null): string | null {
  const cleaned = cleanText(text);
  return cleaned === null ? null : validAmount(cleaned);
}

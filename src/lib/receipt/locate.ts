/**
 * Finds where on the photo a field's value is printed, from the word boxes of the independent
 * OCR read. The review screen draws these boxes over the image, so a person can see at a glance
 * that "59.10" really is the number printed next to "Summe". Nothing here changes a value: a
 * value the OCR did not find simply gets no box.
 */
import type { ReviewedField } from "./types";

/** One word the OCR saw, with its box in the image's own pixels. */
export interface OcrWord {
  readonly text: string;
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

const CURRENCY_MARKS: Readonly<Record<string, readonly string[]>> = {
  EUR: ["€", "eur"],
  USD: ["$", "usd"],
  INR: ["₹", "inr", "rs", "rs."],
  JPY: ["¥", "円", "jpy"],
  GBP: ["£", "gbp"],
  CNY: ["¥", "元", "cny", "rmb"],
};

/** The boxes of the words that show this value, or none when the OCR did not see it. */
export function locateField(
  field: ReviewedField,
  value: string | null,
  words: readonly OcrWord[],
): readonly OcrWord[] {
  if (value === null || value.trim() === "") {
    return [];
  }
  switch (field) {
    case "total":
    case "tax":
      return words.filter((word) => sameAmount(word.text, value));
    case "date":
      return words.filter((word) => showsDate(word.text, value));
    case "merchant":
      return findMerchant(words, value);
    case "currency":
      return findCurrency(words, value);
    default:
      return [];
  }
}

/** An amount in minor units (two decimals), from text like "59,10", "€1.234,50" or "3,510". */
export function amountInCents(text: string): number | null {
  const kept = text.replace(/[^\d.,]/g, "");
  if (!/\d/.test(kept)) {
    return null;
  }
  const decimal = /[.,](\d{1,2})$/.exec(kept);
  const whole = (decimal === null ? kept : kept.slice(0, decimal.index)).replace(/[.,]/g, "");
  const fraction = (decimal?.[1] ?? "").padEnd(2, "0");
  const cents = Number(`${whole === "" ? "0" : whole}${fraction}`);
  return Number.isSafeInteger(cents) ? cents : null;
}

function sameAmount(text: string, value: string): boolean {
  const wanted = amountInCents(value);
  return wanted !== null && wanted > 0 && amountInCents(text) === wanted;
}

/** True when the word holds the day, month and year of an ISO date, in any order or script. */
function showsDate(text: string, isoDate: string): boolean {
  const [year, month, day] = isoDate.split("-").map(Number);
  if (year === undefined || month === undefined || day === undefined) {
    return false;
  }
  const groups = (text.match(/\d+/g) ?? []).map(Number);
  if (groups.length < 3) {
    return false;
  }
  const hasYear = groups.includes(year) || groups.includes(year % 100);
  return hasYear && groups.includes(month) && groups.includes(day);
}

const plain = (text: string) => text.toLowerCase().replace(/[\s.,:;'"!?()&-]/g, "");

/** Words of the merchant's name near the top of the receipt, where names are printed. */
function findMerchant(words: readonly OcrWord[], merchant: string): readonly OcrWord[] {
  const name = plain(merchant);
  const top = words.slice(0, 40);
  const matches = top.filter((word) => {
    const text = plain(word.text);
    return text.length >= 3 && name.includes(text);
  });
  // The name is the first line that matches; the same word later ("412 Hudson St") is not it.
  const first = matches[0];
  if (first === undefined) {
    return [];
  }
  const middle = (word: OcrWord) => (word.y0 + word.y1) / 2;
  return matches.filter((word) => middle(word) >= first.y0 && middle(word) <= first.y1);
}

function findCurrency(words: readonly OcrWord[], code: string): readonly OcrWord[] {
  const marks = CURRENCY_MARKS[code.toUpperCase()] ?? [code.toLowerCase()];
  return words.filter((word) => {
    const text = word.text.toLowerCase();
    return marks.some((mark) => (mark.length === 1 ? text.includes(mark) : text === mark));
  });
}

/** Turns OCR output into the few numbers kept per word, rounded to whole pixels. */
export function toOcrWords(
  raw: readonly {
    readonly text: string;
    readonly bbox: { x0: number; y0: number; x1: number; y1: number };
  }[],
): OcrWord[] {
  return raw
    .filter((word) => word.text.trim() !== "")
    .map(({ text, bbox }) => ({
      text: text.trim(),
      x0: Math.round(bbox.x0),
      y0: Math.round(bbox.y0),
      x1: Math.round(bbox.x1),
      y1: Math.round(bbox.y1),
    }));
}

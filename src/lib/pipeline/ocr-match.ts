/**
 * Independent cross-check: does a value the vision model reported actually appear in the text
 * a separate OCR engine (Tesseract) found on the same image? A model that invents a total will
 * usually fail this, because the invented number is printed nowhere on the receipt.
 */
import { parseAmount } from "../money/money";
import type { ReviewedField } from "../receipt/types";
import type { ReadField } from "../extract/normalise";
import { containsCurrency } from "./ocr-currency";

const NUMBER_TOKEN = /\d[\d.,' ]*\d|\d/g;
const MIN_WORD_LENGTH = 3;

/** True or false when the field can be checked against OCR text, undefined when it cannot. */
export function foundByOcr(
  ocrText: string,
  field: ReviewedField,
  read: ReadField,
): boolean | undefined {
  if (read.value === null || !read.formatValid) {
    return undefined;
  }
  switch (field) {
    case "total":
    case "tax":
      return containsAmount(ocrText, read.value);
    case "date":
      return containsDate(ocrText, read.value, read.printed);
    case "merchant":
      return containsMerchant(ocrText, read.value);
    case "currency":
      return containsCurrency(ocrText, read.value);
    case "category":
      return undefined;
  }
}

/** Compares numbers, not strings, so "1.234,56" on the paper matches "1234.56" from the model. */
export function containsAmount(ocrText: string, amount: string): boolean {
  const tokens = ocrText.match(NUMBER_TOKEN) ?? [];
  return tokens.some((token) => {
    const candidates = [token, ...token.split(" ")];
    return candidates.some((candidate) => parseAmount(candidate)?.equals(amount) === true);
  });
}

export function containsDate(ocrText: string, isoDate: string, printed: string | null): boolean {
  const compactText = compact(ocrText);
  const [year = "", month = "", day = ""] = isoDate.split("-");
  const shortYear = year.slice(2);
  const forms = [
    printed ?? "",
    isoDate,
    `${year}/${month}/${day}`,
    `${year}年${Number(month)}月${Number(day)}日`,
    ...[".", "/", "-"].flatMap((separator) => [
      [day, month, year].join(separator),
      [month, day, year].join(separator),
      [day, month, shortYear].join(separator),
    ]),
  ];
  return forms.some((form) => form !== "" && compactText.includes(compact(form)));
}

/** At least half of the merchant's longer words appear in the OCR text. */
export function containsMerchant(ocrText: string, merchant: string): boolean {
  const compactText = compact(ocrText);
  const words = merchant
    .split(/\s+/)
    .map(compact)
    .filter((word) => [...word].length >= MIN_WORD_LENGTH);
  if (words.length === 0) {
    return compactText.includes(compact(merchant));
  }
  const found = words.filter((word) => compactText.includes(word)).length;
  return found * 2 >= words.length;
}

function compact(text: string): string {
  return text.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
}

/**
 * Exact money arithmetic. Every amount is a decimal.js value or a decimal string; binary
 * floating point never touches money, and no amount is ever produced by a model.
 */
import Decimal from "decimal.js";

export type AmountInput = Decimal | string | number;

const ISO_CODE_PATTERN = /^[A-Z]{3}$/;
const SUPPORTED_CURRENCIES: ReadonlySet<string> = new Set(Intl.supportedValuesOf("currency"));

export function isCurrencyCode(value: string): boolean {
  return ISO_CODE_PATTERN.test(value) && SUPPORTED_CURRENCIES.has(value);
}

/** Minor-unit digits from the platform's currency data: 2 for INR and EUR, 0 for JPY. */
export function fractionDigits(currency: string): number {
  const parts = new Intl.NumberFormat("en", { style: "currency", currency }).formatToParts(1);
  return parts.find((part) => part.type === "fraction")?.value.length ?? 0;
}

export function toDecimal(value: AmountInput): Decimal {
  return value instanceof Decimal ? value : new Decimal(value);
}

export function roundToCurrency(value: AmountInput, currency: string): Decimal {
  return toDecimal(value).toDecimalPlaces(fractionDigits(currency), Decimal.ROUND_HALF_UP);
}

export function convertAmount(amount: AmountInput, rate: AmountInput, target: string): Decimal {
  return roundToCurrency(toDecimal(amount).times(toDecimal(rate)), target);
}

export function sumAmounts(values: readonly AmountInput[]): Decimal {
  return values.reduce<Decimal>((total, value) => total.plus(toDecimal(value)), new Decimal(0));
}

/** Plain decimal string with the currency's fixed number of decimals, e.g. "1316.56". */
export function toMoneyString(value: AmountInput, currency: string): string {
  return roundToCurrency(value, currency).toFixed(fractionDigits(currency));
}

const NUMBER_SHAPE = /^-?\d[\d.,']*$/;

/**
 * Reads an amount the way it is printed on receipts from different countries:
 * "1,234.56", "1.234,56", "12,50", "₹ 2,45,000.00". When both separators appear, the last one
 * is the decimal mark. A lone comma followed by one or two digits is a decimal comma.
 * Returns null instead of guessing when the text is not clearly a number.
 */
export function parseAmount(input: string | number): Decimal | null {
  if (typeof input === "number") {
    return Number.isFinite(input) ? new Decimal(input) : null;
  }
  const compact = input.replace(/[^\d.,'-]/g, "");
  if (!NUMBER_SHAPE.test(compact)) {
    return null;
  }
  const normalised = normaliseSeparators(compact.replace(/'/g, ""));
  if (normalised === null || !/^-?\d+(\.\d+)?$/.test(normalised)) {
    return null;
  }
  return new Decimal(normalised);
}

function normaliseSeparators(text: string): string | null {
  const lastDot = text.lastIndexOf(".");
  const lastComma = text.lastIndexOf(",");
  if (lastDot >= 0 && lastComma >= 0) {
    const decimalMark = lastDot > lastComma ? "." : ",";
    const groupMark = decimalMark === "." ? "," : ".";
    return text.split(groupMark).join("").replace(decimalMark, ".");
  }
  if (lastComma >= 0) {
    return commaOnly(text, lastComma);
  }
  return text.split(".").length > 2 ? null : text;
}

function commaOnly(text: string, lastComma: number): string {
  const digitsAfter = text.length - lastComma - 1;
  const isSingleComma = text.indexOf(",") === lastComma;
  if (isSingleComma && digitsAfter >= 1 && digitsAfter <= 2) {
    return text.replace(",", ".");
  }
  return text.split(",").join("");
}

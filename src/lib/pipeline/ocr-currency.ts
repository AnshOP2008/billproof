/**
 * Currency cross-check against the OCR text. The model infers the currency from symbols or the
 * address; the OCR text shows which currency marks are really printed. Only marks that point to
 * few currencies count ("$" is used by dozens, so it says nothing), and a receipt with no mark
 * at all gives no verdict, so ordinary receipts are never marked down for lacking one.
 */
/** Printed symbols and the currencies that use them. */
const SYMBOLS: readonly [RegExp, readonly string[]][] = [
  [/₹/u, ["INR"]],
  [/€/u, ["EUR"]],
  [/£/u, ["GBP", "EGP"]],
  [/[¥￥]/u, ["JPY", "CNY"]],
  [/円/u, ["JPY"]],
  [/元/u, ["CNY"]],
  [/₩/u, ["KRW"]],
  [/฿/u, ["THB"]],
  [/₱/u, ["PHP"]],
  [/₫/u, ["VND"]],
  [/₺/u, ["TRY"]],
  [/₪/u, ["ILS"]],
  [/د\.?\s?إ/u, ["AED"]],
  [/\bRs\.?(?=\s?\d)/u, ["INR", "NPR", "PKR", "LKR", "MUR"]],
  [/\bRM(?=\s?\d)/u, ["MYR"]],
  [/\bRMB\b/u, ["CNY"]],
];

/**
 * Codes looked for as whole uppercase words. Only common ones that are not English words: many
 * ISO codes are ("CUP", "ALL", "TOP", "PEN"), and a coffee receipt is full of them.
 */
const CODES = new Set(
  (
    "USD EUR GBP INR JPY CNY AED SGD AUD NZD CHF SEK NOK DKK HKD CAD KRW THB MYR IDR ZAR " +
    "NPR PKR LKR VND TWD SAR QAR MXN BRL PLN CZK HUF ILS EGP KES NGN"
  ).split(" "),
);

function printedCodes(ocrText: string): string[] {
  return (ocrText.match(/\b[A-Z]{3}\b/g) ?? []).filter((word) => CODES.has(word));
}

/** Every currency the printed marks point to. */
export function printedCurrencies(ocrText: string): Set<string> {
  const found = new Set(printedCodes(ocrText));
  for (const [pattern, currencies] of SYMBOLS) {
    if (pattern.test(ocrText)) {
      currencies.forEach((currency) => found.add(currency));
    }
  }
  return found;
}

/** True when the marks include the currency, false when they point only elsewhere, else undefined. */
export function containsCurrency(ocrText: string, currency: string): boolean | undefined {
  const found = printedCurrencies(ocrText);
  if (found.size === 0) {
    return undefined;
  }
  return found.has(currency);
}

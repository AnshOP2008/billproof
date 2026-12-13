/**
 * Tax registration numbers printed on a receipt, found in the OCR text and checked in code.
 * A company can reclaim Indian GST only on a bill that carries the supplier's valid GSTIN, and
 * EU VAT only with the seller's VAT number, so finance teams check these before paying out.
 *  - GSTIN: 2-digit state code, the 10-character PAN, an entity digit, "Z", and a check
 *    character over the first 14 (the published mod-36 scheme).
 *  - German USt-IdNr: "DE" and 9 digits, the last a check digit (ISO 7064 MOD 11,10).
 * The check proves a number is well formed, not that it is registered: that needs the
 * government's own lookup, which the report points to.
 */

export type TaxIdKind = "GSTIN" | "VAT";

export interface TaxId {
  readonly kind: TaxIdKind;
  readonly value: string;
  /** True when the check digit matches. */
  readonly valid: boolean;
}

const GSTIN_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const GSTIN_SHAPE = /\b(\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z])\b/g;
const GERMAN_VAT_SHAPE = /\bDE ?(\d{9})\b/g;
/** State codes in use: 01-38 for states and union territories, 97 other territory, 99 centre. */
const VALID_STATE = (code: number) => (code >= 1 && code <= 38) || code === 97 || code === 99;

/** The check character for the first 14 characters of a GSTIN. */
export function gstinCheckChar(first14: string): string {
  let sum = 0;
  for (let index = 0; index < 14; index += 1) {
    const value = GSTIN_CHARS.indexOf(first14.charAt(index));
    const product = value * (index % 2 === 0 ? 1 : 2);
    sum += Math.floor(product / 36) + (product % 36);
  }
  return GSTIN_CHARS.charAt((36 - (sum % 36)) % 36);
}

export function isValidGstin(gstin: string): boolean {
  return (
    gstin.length === 15 &&
    VALID_STATE(Number(gstin.slice(0, 2))) &&
    gstinCheckChar(gstin.slice(0, 14)) === gstin.charAt(14)
  );
}

/** ISO 7064 MOD 11,10 over the first 8 digits gives the 9th. */
export function isValidGermanVat(digits: string): boolean {
  if (!/^\d{9}$/.test(digits)) {
    return false;
  }
  let product = 10;
  for (const digit of digits.slice(0, 8)) {
    let sum = (Number(digit) + product) % 10;
    if (sum === 0) {
      sum = 10;
    }
    product = (sum * 2) % 11;
  }
  const check = (11 - product) % 10;
  return check === Number(digits.charAt(8));
}

/** Every GSTIN and German VAT number in the text, each once, in the order printed. */
export function findTaxIds(text: string): TaxId[] {
  const upper = text.toUpperCase();
  const found = new Map<string, TaxId>();
  for (const [, gstin = ""] of upper.matchAll(GSTIN_SHAPE)) {
    found.set(gstin, { kind: "GSTIN", value: gstin, valid: isValidGstin(gstin) });
  }
  for (const [, digits = ""] of upper.matchAll(GERMAN_VAT_SHAPE)) {
    const value = `DE${digits}`;
    found.set(value, { kind: "VAT", value, valid: isValidGermanVat(digits) });
  }
  return [...found.values()];
}

/** The approver's note for a receipt, or null when there is nothing to say. */
export function taxIdNote(
  ids: readonly TaxId[],
  receipt: { readonly currency: string | null; readonly hasTax: boolean },
): string | null {
  const wrong = ids.find((id) => !id.valid);
  if (wrong !== undefined) {
    const name = wrong.kind === "GSTIN" ? "GSTIN" : "VAT number";
    return `${name} ${wrong.value} fails its check digit: compare it with the photo, and if the photo shows the same, the tax cannot be reclaimed until the seller corrects the bill`;
  }
  const hasGstin = ids.some((id) => id.kind === "GSTIN");
  if (receipt.currency === "INR" && receipt.hasTax && !hasGstin) {
    return "GST is shown but no GSTIN was found on the photo: a GST reclaim needs the seller's GSTIN";
  }
  return null;
}

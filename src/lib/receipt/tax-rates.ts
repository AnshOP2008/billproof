/**
 * A tax amount the AI read is checked against the standard VAT, GST or sales-tax rates of the
 * countries that use the receipt's currency. The implied rate is tax ÷ (total − tax): the rate
 * on the net amount, whether the receipt adds tax or includes it. A rate far outside the
 * standard ones usually means a misread: the subtotal or the total read as the tax, or a digit
 * dropped. It is a note for a person to look at, never a change to the amounts.
 *
 * Loose by design: a basket mixing two rates lands between them, and a tip or service charge
 * lowers the implied rate, so only a rate above the highest standard rate (plus a point for
 * rounding) or below half the lowest is noted. Currencies without one national rate, such as
 * USD and CAD (sales tax differs by state and province) or HKD (no sales tax), are not checked.
 * Rates as published by each tax authority in 2025–26, including reduced rates.
 */
import Decimal from "decimal.js";

export const STANDARD_RATES: Readonly<Record<string, readonly number[]>> = {
  AED: [5],
  AUD: [10],
  CHF: [2.5, 2.6, 3.7, 3.8, 7.7, 8.1],
  CNY: [1, 3, 6, 9, 13],
  EUR: [3, 4, 5, 5.5, 6, 7, 8, 9, 10, 12, 13, 13.5, 14, 17, 19, 20, 21, 22, 23, 24, 25.5, 27],
  GBP: [5, 20],
  IDR: [11, 12],
  INR: [0.25, 3, 5, 12, 18, 28, 40],
  JPY: [8, 10],
  KRW: [10],
  MYR: [5, 6, 8, 10],
  NZD: [15],
  SEK: [6, 12, 25],
  SGD: [7, 8, 9],
  THB: [7],
  ZAR: [15],
};

/** The tax as a percentage of the net amount, or null when it cannot be worked out. */
export function impliedTaxRate(total: string, tax: string): Decimal | null {
  const gross = new Decimal(total);
  const amount = new Decimal(tax);
  const net = gross.minus(amount);
  if (amount.lessThanOrEqualTo(0) || net.lessThanOrEqualTo(0)) {
    return null;
  }
  return amount.div(net).times(100);
}

export function taxRateNote(total: string, tax: string, currency: string): string | null {
  const rates = STANDARD_RATES[currency];
  if (rates === undefined) {
    return null;
  }
  const rate = impliedTaxRate(total, tax);
  if (rate === null) {
    return new Decimal(tax).greaterThanOrEqualTo(total) && new Decimal(tax).greaterThan(0)
      ? `Tax (${tax} ${currency}) is not less than the total: check the tax figure`
      : null;
  }
  const lowest = Math.min(...rates);
  const highest = Math.max(...rates);
  if (rate.lessThan(lowest / 2) || rate.greaterThan(highest + 1)) {
    const shown = rate.toDecimalPlaces(1).toFixed();
    return `Tax is ${shown} % of the net amount; standard rates for ${currency} are ${String(lowest)}–${String(highest)} %: check the tax figure`;
  }
  return null;
}

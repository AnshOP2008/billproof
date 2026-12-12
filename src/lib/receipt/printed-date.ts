/**
 * Checks the model's ISO date against the date printed on the receipt, in code.
 *
 * "03/04/2026" is 3 April in most of the world and March 4 in the US. A model asked for an ISO
 * date has to pick one, and a wrong pick also changes the exchange rate used. So when the printed
 * date is all digits, code works out every valid reading:
 *  - the ISO date matches none of them: it contradicts the receipt (a misread digit or year);
 *  - it matches one of two valid readings: the order is a guess, settled only when the currency
 *    has a clear local convention (month-first for USD and PHP, year-first for JPY, CNY, KRW
 *    and TWD, day-first for most others) and
 *    the model followed it;
 *  - otherwise it is consistent. Dates printed with month names are left to the other checks.
 */
import { isIsoDate } from "../shared/dates";

export type PrintedDateCheck = "consistent" | "contradicts" | "ambiguous" | "unknown";

type Order = "day-first" | "month-first" | "year-first";

const MONTH_FIRST = new Set(["USD", "PHP"]);
/** East Asian receipts write the year first, often as two digits ("26.03.07"). */
const YEAR_FIRST_CURRENCIES = new Set(["JPY", "CNY", "KRW", "TWD"]);
/** Currencies used across regions that write dates both ways. */
const MIXED = new Set(["CAD"]);

const YEAR_FIRST = /^\D*(\d{4})\s*[./\-年]\s*(\d{1,2})\s*[./\-月]\s*(\d{1,2})(?!\d)/;
const YEAR_LAST = /^\D*(\d{1,2})\s*[./\-]\s*(\d{1,2})\s*[./\-]\s*(\d{4}|\d{2})(?!\d)/;

/** The local order for a currency, or null when there is no single convention. */
export function usualOrder(currency: string | null): Order | null {
  if (currency === null || MIXED.has(currency)) {
    return null;
  }
  if (YEAR_FIRST_CURRENCIES.has(currency)) {
    return "year-first";
  }
  return MONTH_FIRST.has(currency) ? "month-first" : "day-first";
}

function iso(year: string, month: string, day: string): string | null {
  const text = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  return isIsoDate(text) ? text : null;
}

/** The first all-digit date in the printed text, with each valid reading. */
export function readingsOf(printed: string): Map<Order, string> {
  const readings = new Map<Order, string>();
  const text = printed.trim();
  const yearFirst = YEAR_FIRST.exec(text);
  if (yearFirst !== null) {
    const [, year = "", month = "", day = ""] = yearFirst;
    const date = iso(year, month, day);
    if (date !== null) {
      readings.set("year-first", date);
    }
    return readings;
  }
  const yearLast = YEAR_LAST.exec(text);
  if (yearLast !== null) {
    const [, first = "", second = "", rawYear = ""] = yearLast;
    const year = rawYear.length === 2 ? `20${rawYear}` : rawYear;
    const dayFirst = iso(year, second, first);
    const monthFirst = iso(year, first, second);
    if (dayFirst !== null) {
      readings.set("day-first", dayFirst);
    }
    if (monthFirst !== null) {
      readings.set("month-first", monthFirst);
    }
    const shortYearFirst = rawYear.length === 2 ? iso(`20${first}`, second, rawYear) : null;
    if (shortYearFirst !== null && first.length === 2) {
      readings.set("year-first", shortYearFirst);
    }
  }
  return readings;
}

export function checkPrintedDate(
  printed: string | null,
  isoDate: string,
  currency: string | null,
): PrintedDateCheck {
  const readings = readingsOf(printed ?? "");
  if (readings.size === 0) {
    return "unknown";
  }
  const values = [...readings.values()];
  if (!values.includes(isoDate)) {
    return "contradicts";
  }
  if (new Set(values).size === 1) {
    return "consistent";
  }
  const usual = usualOrder(currency);
  return usual !== null && readings.get(usual) === isoDate ? "consistent" : "ambiguous";
}

/**
 * Checks the model's ISO date against the date printed on the receipt, in code.
 *
 * "03/04/2026" is 3 April in most of the world and March 4 in the US. A model asked for an ISO
 * date has to pick one, and a wrong pick also changes the exchange rate used. So when the printed
 * date is all digits, code works out every valid reading:
 *  - the ISO date matches none of them: it contradicts the receipt (a misread digit or year);
 *  - it matches one of two valid readings: the order is a guess, settled only when the currency
 *    has a clear local convention (month-first for USD and PHP, year-first for JPY, CNY, KRW
 *    and TWD, day-first for most others) and the model followed it;
 *  - otherwise it is consistent. Month names in English, German, French, Spanish,
 *    Italian and Portuguese ("Mar 12, 2026", "7. März 2026") are read too; other languages'
 *    month names are left to the OCR and second-model checks.
 */
import { isIsoDate } from "../shared/dates";

export type PrintedDateCheck = "consistent" | "contradicts" | "ambiguous" | "unknown";

type Order = "day-first" | "month-first" | "year-first" | "named-month";

const MONTH_FIRST = new Set(["USD", "PHP"]);
/** East Asian receipts write the year first, often as two digits ("26.03.07"). */
const YEAR_FIRST_CURRENCIES = new Set(["JPY", "CNY", "KRW", "TWD"]);
/** Currencies used across regions that write dates both ways. */
const MIXED = new Set(["CAD"]);

const YEAR_FIRST = /^\D*(\d{4})\s*[./\-年]\s*(\d{1,2})\s*[./\-月]\s*(\d{1,2})(?!\d)/;
/**
 * Month words, without accents, in the languages of the sample receipts' neighbours: English,
 * German, French, Spanish, Italian and Portuguese, full names and the usual short forms. Whole
 * words only, so "maybe" is not May.
 */
const MONTH_WORDS: readonly (readonly string[])[] = [
  [
    "january",
    "jan",
    "januar",
    "janner",
    "janvier",
    "janv",
    "enero",
    "ene",
    "gennaio",
    "gen",
    "janeiro",
  ],
  ["february", "feb", "februar", "fevrier", "fevr", "febrero", "febbraio", "fevereiro", "fev"],
  ["march", "mar", "marz", "maerz", "mars", "marzo", "marco"],
  ["april", "apr", "avril", "avr", "abril", "abr", "aprile"],
  ["may", "mai", "mayo", "maggio", "mag", "maio"],
  ["june", "jun", "juni", "juin", "junio", "giugno", "giu", "junho"],
  ["july", "jul", "juli", "juillet", "juil", "julio", "luglio", "lug", "julho"],
  ["august", "aug", "aout", "agosto", "ago"],
  [
    "september",
    "sep",
    "sept",
    "septembre",
    "septiembre",
    "setiembre",
    "settembre",
    "set",
    "setembro",
  ],
  ["october", "oct", "okt", "oktober", "octobre", "octubre", "ottobre", "ott", "outubro"],
  ["november", "nov", "novembre", "noviembre", "novembro"],
  ["december", "dec", "dez", "dezember", "decembre", "diciembre", "dic", "dicembre", "dezembro"],
];
/** "Mar 12, 2026" or "MAR 13 2026". */
const NAMED_MONTH_FIRST = /(?<!\p{L})(\p{L}{3,9})\.?\s(\d{1,2})(?:st|nd|rd|th)?,?\s(\d{4})\b/u;
/** "18 November 2026", "7. März 2026", "1er mars 2026" or "5 de marzo de 2026". */
const NAMED_DAY_FIRST =
  /\b(\d{1,2})(?:st|nd|rd|th|er|\.)?\s(?:de\s)?(\p{L}{3,9})\.?,?\s(?:de\s)?(\d{4})\b/u;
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
  const text = printed.trim();
  const yearFirst = YEAR_FIRST.exec(text);
  if (yearFirst !== null) {
    const [, year = "", month = "", day = ""] = yearFirst;
    return onlyValid([["year-first", iso(year, month, day)]]);
  }
  const named = namedMonthDate(text);
  if (named !== null) {
    return onlyValid([["named-month", named]]);
  }
  const yearLast = YEAR_LAST.exec(text);
  if (yearLast === null) {
    return new Map();
  }
  const [, first = "", second = "", rawYear = ""] = yearLast;
  const shortYear = rawYear.length === 2;
  const year = shortYear ? `20${rawYear}` : rawYear;
  return onlyValid([
    ["day-first", iso(year, second, first)],
    ["month-first", iso(year, first, second)],
    ["year-first", shortYear && first.length === 2 ? iso(`20${first}`, second, rawYear) : null],
  ]);
}

function onlyValid(candidates: readonly [Order, string | null][]): Map<Order, string> {
  const readings = new Map<Order, string>();
  for (const [order, date] of candidates) {
    if (date !== null) {
      readings.set(order, date);
    }
  }
  return readings;
}

/** The month number for a month word in any listed language, or 0. */
export function monthOfWord(word: string): number {
  const plain = word.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return MONTH_WORDS.findIndex((words) => words.includes(plain)) + 1;
}

function namedMonthDate(text: string): string | null {
  const monthFirst = NAMED_MONTH_FIRST.exec(text);
  const dayFirst = NAMED_DAY_FIRST.exec(text);
  const candidates: (readonly [string, string, string])[] = [];
  if (monthFirst !== null) {
    candidates.push([monthFirst[1] ?? "", monthFirst[2] ?? "", monthFirst[3] ?? ""]);
  }
  if (dayFirst !== null) {
    candidates.push([dayFirst[2] ?? "", dayFirst[1] ?? "", dayFirst[3] ?? ""]);
  }
  for (const [word, day, year] of candidates) {
    const month = monthOfWord(word);
    if (month > 0) {
      return iso(year, String(month), day);
    }
  }
  return null;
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

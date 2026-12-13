/**
 * A per diem is the daily allowance a company pays for meals and small costs on a trip, instead
 * of a receipt for each. The person types the place, the first and last day and the company's
 * rate; the number of days (both ends counted) and the total are worked out here in exact
 * decimals, so the report never holds a hand-multiplied number. It is filed under Meals and
 * marked on every row, and meal receipts on the same days are pointed out (perDiemOverlap).
 */
import Decimal from "decimal.js";
import { validAmount } from "../extract/normalise";
import { toMoneyString } from "../money/money";
import { daysBetween, isIsoDate } from "../shared/dates";
import { failure, success, type Result } from "../shared/result";
import { declaredRecord } from "./declared";
import type { ReceiptRecord } from "./record";

export interface PerDiemDays {
  readonly first: string;
  readonly last: string;
  readonly days: number;
  readonly rate: string;
}

export interface PerDiemInput {
  readonly place: string;
  readonly first: string;
  readonly last: string;
  readonly rate: string;
  readonly currency: string;
}

/** Longer than any business trip a single report should cover. */
export const MAX_PER_DIEM_DAYS = 90;
const MAX_DAILY_RATE = 1_000_000;

function dayCount(first: string, last: string): Result<number> {
  if (!isIsoDate(first) || !isIsoDate(last)) {
    return failure("Days: choose the first and the last day");
  }
  const days = daysBetween(first, last) + 1;
  if (days < 1) {
    return failure("Days: the last day is before the first");
  }
  if (days > MAX_PER_DIEM_DAYS) {
    return failure(`Days: at most ${String(MAX_PER_DIEM_DAYS)} days in one entry`);
  }
  return success(days);
}

function dailyRate(text: string): Result<string> {
  const value = validAmount(text.trim());
  if (
    value === null ||
    new Decimal(value).isZero() ||
    new Decimal(value).greaterThan(MAX_DAILY_RATE)
  ) {
    return failure("Rate per day: type an amount above 0");
  }
  return success(new Decimal(value).toString());
}

/** The note shown on the row, CSV and PDF. */
export function perDiemNote(perDiem: PerDiemDays, currency: string): string {
  const unit = perDiem.days === 1 ? "day" : "days";
  return `Per diem: ${String(perDiem.days)} ${unit} at ${perDiem.rate} ${currency}/day, worked out in code`;
}

export function perDiemRecord(id: string, input: PerDiemInput, now: Date): Result<ReceiptRecord> {
  const days = dayCount(input.first, input.last);
  const rate = dailyRate(input.rate);
  const place = input.place.trim();
  const problems = [days, rate].flatMap((checked) => (checked.ok ? [] : [checked.error]));
  if (place === "") {
    problems.push("Place: type the city or trip");
  }
  if (!days.ok || !rate.ok || problems.length > 0) {
    return failure(problems.join(". "));
  }
  const total = toMoneyString(new Decimal(rate.value).times(days.value), input.currency);
  const title = `Per diem: ${place.slice(0, 60)}`;
  const declared = declaredRecord(
    id,
    { merchant: title, date: input.first, currency: input.currency, total, category: "meals" },
    now,
  );
  if (!declared.ok) {
    return declared;
  }
  const perDiem: PerDiemDays = {
    first: input.first,
    last: input.last,
    days: days.value,
    rate: rate.value,
  };
  return success({ ...declared.value, fileName: title, perDiem });
}

/** True when a meal on this date is already paid for by one of the per diems. */
export function perDiemOverlap(date: string, perDiems: readonly PerDiemDays[]): boolean {
  return perDiems.some((perDiem) => date >= perDiem.first && date <= perDiem.last);
}

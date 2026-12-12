/**
 * Who was at a business meal or event. Expense policies and tax rules ask for the names (and
 * often the company) of everyone at a meal or entertainment expense, and a per-person limit
 * divides the bill by them. Names are typed comma-separated: "Priya (Acme), Ravi, me".
 */
import Decimal from "decimal.js";
import { toMoneyString } from "../money/money";
import { failure, success, type Result } from "../shared/result";
import type { Category } from "./types";

export const MAX_ATTENDEES = 30;
const MAX_LENGTH = 60;

/** Categories whose receipts ask who was there. */
export const ATTENDEE_CATEGORIES: readonly Category[] = ["meals", "entertainment"];

export function parseAttendees(text: string): Result<string[]> {
  const byKey = new Map<string, string>();
  for (const raw of text.split(",")) {
    const name = raw.trim().replace(/\s+/g, " ");
    if (name !== "" && !byKey.has(name.toLowerCase())) {
      byKey.set(name.toLowerCase(), name);
    }
  }
  const names = [...byKey.values()];
  if (names.length > MAX_ATTENDEES) {
    return failure(`Up to ${String(MAX_ATTENDEES)} people`);
  }
  if (names.some((name) => name.length > MAX_LENGTH)) {
    return failure(`Each name up to ${String(MAX_LENGTH)} characters, company included`);
  }
  return success(names);
}

/** How many people a receipt was for: the attendees or the people sharing it, whichever is more. */
export function headcount(sharedBy: readonly string[], attendees: readonly string[] = []): number {
  return Math.max(1, sharedBy.length, attendees.length);
}

/** The cost per person, rounded to the currency, or null when there is no amount. */
export function perPerson(total: string | null, people: number, currency: string): string | null {
  if (total === null || people < 1) {
    return null;
  }
  return toMoneyString(new Decimal(total).dividedBy(people), currency);
}

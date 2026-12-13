/**
 * Who the report is from and for, why, the trip dates, an optional budget and any cash advance
 * already received. A freelancer bills
 * a client, a student treasurer reports against an event budget, a team files a trip.
 */
import Decimal from "decimal.js";
import { z } from "zod";
import { validAmount } from "../extract/normalise";
import { toMoneyString } from "../money/money";

const text = (max: number) => z.string().trim().max(max).catch("");
const optionalDate = z.union([z.iso.date(), z.literal("")]).catch("");

const optionalAmount = z
  .string()
  .trim()
  .transform((value) => (value === "" ? "" : (validAmount(value) ?? "")))
  .catch("");

export const reportDetailsSchema = z.object({
  preparedBy: text(80),
  reportFor: text(80),
  purpose: text(200),
  tripStart: optionalDate,
  tripEnd: optionalDate,
  budget: optionalAmount,
  /** Cash the company paid out before the trip, in the report currency. */
  advance: optionalAmount,
});
export type ReportDetails = z.infer<typeof reportDetailsSchema>;

export const EMPTY_DETAILS: ReportDetails = {
  preparedBy: "",
  reportFor: "",
  purpose: "",
  tripStart: "",
  tripEnd: "",
  budget: "",
  advance: "",
};

/** Reads stored details, keeping every valid field and blanking any that is not. */
export function parseDetails(value: unknown): ReportDetails {
  const parsed = reportDetailsSchema.safeParse(value);
  return parsed.success ? parsed.data : EMPTY_DETAILS;
}

export interface BudgetStatus {
  readonly budget: string;
  readonly left: string;
  readonly over: boolean;
  /** Share of the budget spent, as a whole percent. */
  readonly percent: number;
}

export function budgetStatus(
  grandTotal: string,
  budget: string,
  currency: string,
): BudgetStatus | null {
  if (budget === "" || new Decimal(budget).isZero()) {
    return null;
  }
  const spent = new Decimal(grandTotal);
  const limit = new Decimal(budget);
  const left = limit.minus(spent);
  return {
    budget: toMoneyString(limit, currency),
    left: toMoneyString(left.abs(), currency),
    over: left.isNegative(),
    percent: spent.div(limit).times(100).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber(),
  };
}

/**
 * Who owes whom once a cash advance is set against the report total: the company pays the
 * rest, or the person returns what was not spent. Exact decimals, rounded to the currency.
 */
export interface AdvanceSettlement {
  readonly advance: string;
  readonly balance: string;
  readonly direction: "company-owes" | "return" | "settled";
}

export function advanceSettlement(
  grandTotal: string,
  advance: string,
  currency: string,
): AdvanceSettlement | null {
  if (advance === "" || new Decimal(advance).isZero()) {
    return null;
  }
  const difference = new Decimal(grandTotal).minus(advance);
  let direction: AdvanceSettlement["direction"] = "company-owes";
  if (difference.isZero()) {
    direction = "settled";
  } else if (difference.isNegative()) {
    direction = "return";
  }
  return {
    advance: toMoneyString(new Decimal(advance), currency),
    balance: toMoneyString(difference.abs(), currency),
    direction,
  };
}

/** The settlement as one sentence, for the PDF. */
export function advanceLine(settlement: AdvanceSettlement, currency: string): string {
  const received = `Advance received: ${settlement.advance} ${currency}.`;
  if (settlement.direction === "settled") {
    return `${received} The advance covers the report exactly: nothing to pay either way.`;
  }
  return settlement.direction === "return"
    ? `${received} You return ${settlement.balance} ${currency} to the company.`
    : `${received} The company owes you ${settlement.balance} ${currency}.`;
}

/** The details as "label: value" lines for the PDF header, skipping blanks. */
export function detailLines(details: ReportDetails, currency: string): string[] {
  const trip =
    details.tripStart !== "" || details.tripEnd !== ""
      ? `${details.tripStart || "?"} to ${details.tripEnd || "?"}`
      : "";
  const entries: [string, string][] = [
    ["Prepared by", details.preparedBy],
    ["For", details.reportFor],
    ["Purpose", details.purpose],
    ["Dates", trip],
    [
      "Budget",
      details.budget === "" ? "" : `${toMoneyString(details.budget, currency)} ${currency}`,
    ],
  ];
  return entries.filter((entry) => entry[1] !== "").map(([label, value]) => `${label}: ${value}`);
}

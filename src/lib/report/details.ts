/**
 * Who the report is from and for, why, the trip dates and an optional budget. A freelancer bills
 * a client, a student treasurer reports against an event budget, a team files a trip.
 */
import Decimal from "decimal.js";
import { z } from "zod";
import { validAmount } from "../extract/normalise";
import { toMoneyString } from "../money/money";

const text = (max: number) => z.string().trim().max(max).catch("");
const optionalDate = z.union([z.iso.date(), z.literal("")]).catch("");

export const reportDetailsSchema = z.object({
  preparedBy: text(80),
  reportFor: text(80),
  purpose: text(200),
  tripStart: optionalDate,
  tripEnd: optionalDate,
  budget: z
    .string()
    .trim()
    .transform((value) => (value === "" ? "" : (validAmount(value) ?? "")))
    .catch(""),
});
export type ReportDetails = z.infer<typeof reportDetailsSchema>;

export const EMPTY_DETAILS: ReportDetails = {
  preparedBy: "",
  reportFor: "",
  purpose: "",
  tripStart: "",
  tripEnd: "",
  budget: "",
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

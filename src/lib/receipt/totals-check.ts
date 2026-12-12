/**
 * Arithmetic check of a receipt: can its line items (or subtotal), tax, tip and discount
 * produce the printed total? Vision models are known to invent totals, so this runs in code.
 */
import Decimal from "decimal.js";
import { fractionDigits, sumAmounts, toDecimal, toMoneyString } from "../money/money";

export interface TotalsInput {
  readonly currency: string;
  readonly total: string | null;
  readonly subtotal?: string | null;
  readonly tax?: string | null;
  readonly tip?: string | null;
  readonly discount?: string | null;
  readonly lineItems?: readonly { readonly amount: string | null }[];
}

export type TotalsCheck =
  | { readonly status: "match"; readonly explanation: string }
  | { readonly status: "not_checkable"; readonly explanation: string }
  | {
      readonly status: "mismatch";
      readonly expected: string;
      readonly difference: string;
      readonly explanation: string;
    };

export function checkTotals(input: TotalsInput): TotalsCheck {
  if (input.total === null) {
    return { status: "not_checkable", explanation: "No total was read" };
  }
  const base = baseAmount(input);
  if (base === null) {
    return { status: "not_checkable", explanation: "No complete line items or subtotal to add up" };
  }
  const total = toDecimal(input.total);
  const extras = toDecimal(input.tax ?? 0)
    .plus(input.tip ?? 0)
    .minus(input.discount ?? 0);
  const withoutTax = toDecimal(input.tip ?? 0).minus(input.discount ?? 0);
  const candidates = [base.amount.plus(extras), base.amount.plus(withoutTax)];
  const tolerance = toleranceFor(input.currency, base.lineCount);
  const closest = closestCandidate(candidates, total);
  if (closest.minus(total).abs().lte(tolerance)) {
    return {
      status: "match",
      explanation: "Line items, tax, tip and discount add up to the total",
    };
  }
  const roundedTo = cashRoundingStep(closest, total, input.currency);
  if (roundedTo !== null) {
    return {
      status: "match",
      explanation: `Line items, tax, tip and discount add up to ${toMoneyString(closest, input.currency)}, rounded to the nearest ${roundedTo.toString()} as printed`,
    };
  }
  const difference = toMoneyString(total.minus(closest).abs(), input.currency);
  const expected = toMoneyString(closest, input.currency);
  return {
    status: "mismatch",
    expected,
    difference,
    explanation: `Items add up to ${expected} but the total says ${toMoneyString(total, input.currency)} (off by ${difference})`,
  };
}

function baseAmount(input: TotalsInput): { amount: Decimal; lineCount: number } | null {
  const lineItems = input.lineItems ?? [];
  if (lineItems.length > 0) {
    const amounts = lineItems.map((item) => item.amount);
    if (amounts.some((amount) => amount === null)) {
      return null;
    }
    return {
      amount: sumAmounts(amounts.filter((amount) => amount !== null)),
      lineCount: amounts.length,
    };
  }
  if (input.subtotal !== undefined && input.subtotal !== null) {
    return { amount: toDecimal(input.subtotal), lineCount: 1 };
  }
  return null;
}

/** Half a minor unit per line (each line may be rounded), and never less than one minor unit. */
function toleranceFor(currency: string, lineCount: number): Decimal {
  const minorUnit = new Decimal(10).pow(-fractionDigits(currency));
  return Decimal.max(minorUnit, minorUnit.times(lineCount).dividedBy(2));
}

/** Cash rounding steps, in whole currency units: a rupee, half a unit, ten or five cents. */
const CASH_STEPS = ["1", "0.5", "0.1", "0.05"].map((step) => new Decimal(step));

/**
 * Many bills round the payable total to a cash step (India to the rupee, Switzerland to five
 * cents) and print a "round off" line. The total is accepted when it is exactly the added-up
 * amount rounded to one such step; any other difference is still a mismatch.
 */
function cashRoundingStep(amount: Decimal, total: Decimal, currency: string): Decimal | null {
  const minorUnit = new Decimal(10).pow(-fractionDigits(currency));
  const step = CASH_STEPS.find(
    (candidate) =>
      candidate.gt(minorUnit) &&
      amount
        .dividedBy(candidate)
        .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
        .times(candidate)
        .eq(total),
  );
  return step ?? null;
}

function closestCandidate(candidates: readonly Decimal[], total: Decimal): Decimal {
  return candidates.reduce((best, candidate) =>
    candidate.minus(total).abs().lt(best.minus(total).abs()) ? candidate : best,
  );
}

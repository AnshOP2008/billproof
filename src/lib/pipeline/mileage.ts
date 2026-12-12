/**
 * Driving a private car for work is paid per distance, not by receipt. A mileage entry is a
 * declared expense whose total is worked out here (distance × rate, in exact decimals) rather
 * than typed, so the report never holds a hand-multiplied number. It is marked on every row.
 */
import Decimal from "decimal.js";
import { validAmount } from "../extract/normalise";
import { toMoneyString } from "../money/money";
import { failure, success, type Result } from "../shared/result";
import { declaredRecord } from "./declared";
import type { ReceiptRecord } from "./record";

export type DistanceUnit = "km" | "mi";

export interface MileageTrip {
  readonly distance: string;
  readonly unit: DistanceUnit;
  readonly rate: string;
}

export interface MileageInput {
  readonly from: string;
  readonly to: string;
  readonly date: string;
  readonly distance: string;
  readonly unit: DistanceUnit;
  readonly rate: string;
  readonly currency: string;
}

const MAX_DISTANCE = 10_000;

function positive(text: string, label: string, max: number): Result<string> {
  const value = validAmount(text.trim());
  if (value === null || new Decimal(value).isZero() || new Decimal(value).greaterThan(max)) {
    return failure(`${label}: type a number above 0 and up to ${String(max)}`);
  }
  return success(new Decimal(value).toString());
}

/** The note shown on the row, CSV and PDF. */
export function mileageNote(trip: MileageTrip, currency: string): string {
  return `Mileage: ${trip.distance} ${trip.unit} at ${trip.rate} ${currency}/${trip.unit}, worked out in code`;
}

export function mileageRecord(id: string, input: MileageInput, now: Date): Result<ReceiptRecord> {
  const distance = positive(input.distance, "Distance", MAX_DISTANCE);
  const rate = positive(input.rate, "Rate", 100);
  const route = [input.from.trim(), input.to.trim()].filter((part) => part !== "");
  const problems = [distance, rate].flatMap((checked) => (checked.ok ? [] : [checked.error]));
  if (route.length === 0) {
    problems.push("Route: type where you drove from or to");
  }
  if (!distance.ok || !rate.ok || problems.length > 0) {
    return failure(problems.join(". "));
  }
  const total = toMoneyString(new Decimal(distance.value).times(rate.value), input.currency);
  const declared = declaredRecord(
    id,
    {
      merchant: `Mileage: ${route.join(" → ")}`,
      date: input.date,
      currency: input.currency,
      total,
      category: "local_transport",
    },
    now,
  );
  if (!declared.ok) {
    return declared;
  }
  const mileage: MileageTrip = { distance: distance.value, unit: input.unit, rate: rate.value };
  return success({ ...declared.value, fileName: `Mileage: ${route.join(" → ")}`, mileage });
}

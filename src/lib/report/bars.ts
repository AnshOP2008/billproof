/** Bar lengths for the spend charts, as a percentage of the largest value (exact decimals). */
import Decimal from "decimal.js";

export interface Bar {
  readonly label: string;
  readonly amount: string;
  /** 0–100, relative to the largest amount. */
  readonly percent: number;
}

export function toBars(
  entries: readonly { readonly label: string; readonly amount: string }[],
): Bar[] {
  const largest = Decimal.max(0, ...entries.map((entry) => entry.amount));
  return entries.map((entry) => ({
    ...entry,
    percent: largest.isZero()
      ? 0
      : new Decimal(entry.amount).dividedBy(largest).times(100).toDecimalPlaces(1).toNumber(),
  }));
}

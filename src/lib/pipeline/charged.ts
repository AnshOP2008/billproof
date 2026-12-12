/**
 * What the bank or card actually charged for a receipt, in the report currency, typed from the
 * person's statement. Banks add a margin to the ECB rate, and a currency the ECB does not publish
 * has no rate at all, so the statement amount replaces the converted amount for that receipt.
 * The rate shown becomes charged ÷ total, and the row says how far it is from the ECB rate.
 */
import Decimal from "decimal.js";
import { validAmount } from "../extract/normalise";
import { toMoneyString } from "../money/money";
import { failure, success, type Result } from "../shared/result";
import type { ReceiptRecord } from "./record";

export interface ChargedAmount {
  /** Exact decimal string in the report currency. */
  readonly amount: string;
  readonly currency: string;
}

export interface Conversion {
  readonly rate: string | null;
  readonly rateDate: string | null;
  readonly convertedTotal: string | null;
  /** Said on the row when the statement amount was used. */
  readonly note: string | null;
}

const RATE_DIGITS = 8;

export function validateCharged(text: string, reportCurrency: string): Result<ChargedAmount> {
  const amount = validAmount(text.trim());
  if (amount === null || new Decimal(amount).isZero()) {
    return failure("Type the amount your statement shows, for example 2512.40");
  }
  return success({ amount: toMoneyString(amount, reportCurrency), currency: reportCurrency });
}

/** The statement amount, if one was set for this report currency; otherwise null. */
export function chargedIn(record: ReceiptRecord, reportCurrency: string): string | null {
  const charged = record.charged;
  return charged !== undefined && charged.currency === reportCurrency ? charged.amount : null;
}

/** Charged ÷ total, to eight significant digits; null when the total is zero. */
export function impliedRate(charged: string, total: string): string | null {
  const original = new Decimal(total);
  return original.isZero()
    ? null
    : new Decimal(charged).dividedBy(original).toSignificantDigits(RATE_DIGITS).toString();
}

/** The conversion of one row: the statement amount when there is one, else the ECB rate. */
export function convertRow(input: {
  readonly total: string | null;
  readonly date: string | null;
  readonly reportCurrency: string;
  readonly charged: string | null;
  readonly ecb: { readonly rate: string; readonly date: string } | null;
}): Conversion {
  const { total, date, reportCurrency, charged, ecb } = input;
  const ecbConverted =
    total === null || ecb === null
      ? null
      : toMoneyString(new Decimal(total).times(ecb.rate), reportCurrency);
  if (charged === null || total === null) {
    return {
      rate: ecb?.rate ?? null,
      rateDate: ecb?.date ?? null,
      convertedTotal: ecbConverted,
      note: null,
    };
  }
  const comparison =
    ecbConverted === null
      ? "no ECB rate to compare"
      : `the ECB rate gives ${ecbConverted} ${reportCurrency}`;
  return {
    rate: impliedRate(charged, total),
    rateDate: date,
    convertedTotal: charged,
    note: `Converted amount from your statement: ${charged} ${reportCurrency} (${comparison})`,
  };
}

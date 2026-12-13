/**
 * Builds the report from stored receipts: each row's amount converted at its own date's rate,
 * its problems listed, and the totals computed only from rows a person can trust. Runs again
 * on every edit, so a correction updates the report and totals at once.
 */
import { validCategory } from "../extract/normalise";
import type { RateQuote } from "../fx/frankfurter";
import { isCountedInTotals } from "../receipt/confidence";
import { findDuplicates, type DuplicateMatch } from "../receipt/duplicates";
import type { ReviewedField } from "../receipt/types";
import { buildTotals, type ReportRow, type ReportTotals } from "../report/totals";
import { chargedIn, convertRow } from "./charged";
import { DECLARED_NOTE } from "./declared";
import { mileageNote } from "./mileage";
import { perDiemNote } from "./per-diem";
import { describeIssues, type Issue } from "./issues";
import { findTaxIds } from "../receipt/tax-id";
import { checkedValue, effectiveField, type ReceiptRecord } from "./record";

/** Fields that decide the converted amount: all must be trusted before a row is counted. */
const MONEY_FIELDS: readonly ReviewedField[] = ["total", "currency", "date"];

export interface Report {
  readonly rows: readonly ReportRow[];
  readonly totals: ReportTotals;
  readonly issues: ReadonlyMap<string, readonly Issue[]>;
  readonly duplicates: readonly DuplicateMatch[];
}

export function rateKey(base: string, quote: string, date: string): string {
  return `${base}:${quote}:${date}`;
}

/** The exchange rates the report needs, for fetching before it is built. */
export function neededRates(
  records: readonly ReceiptRecord[],
  reportCurrency: string,
): { base: string; quote: string; date: string }[] {
  const requests = new Map<string, { base: string; quote: string; date: string }>();
  for (const record of records) {
    const currency = checkedValue(record, "currency");
    const date = checkedValue(record, "date");
    if (currency !== null && date !== null && currency !== reportCurrency) {
      requests.set(rateKey(currency, reportCurrency, date), {
        base: currency,
        quote: reportCurrency,
        date,
      });
    }
  }
  return [...requests.values()];
}

export function buildReport(
  records: readonly ReceiptRecord[],
  rates: ReadonlyMap<string, RateQuote>,
  reportCurrency: string,
): Report {
  const duplicates = findDuplicates(records.map(toDuplicateCandidate));
  const laterDuplicates = new Map(duplicates.map((match) => [match.secondId, match]));
  const issues = new Map<string, readonly Issue[]>();
  const rows = records.map((record) => {
    const rate = rateFor(record, rates, reportCurrency);
    const duplicate = laterDuplicates.get(record.id);
    const hasRate = rate !== null || chargedIn(record, reportCurrency) !== null;
    const recordIssues = describeIssues(record, duplicates, hasRate);
    issues.set(record.id, recordIssues);
    return toRow(record, rate, reportCurrency, duplicate, recordIssues);
  });
  return { rows, totals: buildTotals(rows, reportCurrency), issues, duplicates };
}

function toRow(
  record: ReceiptRecord,
  rate: RateQuote | null,
  reportCurrency: string,
  duplicate: DuplicateMatch | undefined,
  issues: readonly Issue[],
): ReportRow {
  const total = checkedValue(record, "total");
  const currency = checkedValue(record, "currency");
  const category = checkedValue(record, "category");
  const trusted = MONEY_FIELDS.every((field) => {
    const { level, source } = effectiveField(record, field);
    return isCountedInTotals(level, source === "corrected" || source === "confirmed");
  });
  const heldAsDuplicate = duplicate !== undefined && !record.keepDespiteDuplicate;
  const conversion = convertRow({
    total,
    date: checkedValue(record, "date"),
    reportCurrency,
    charged: chargedIn(record, reportCurrency),
    ecb: rate,
  });
  return {
    id: record.id,
    merchant: effectiveField(record, "merchant").value,
    date: checkedValue(record, "date"),
    category: category === null ? null : validCategory(category),
    originalTotal: total,
    originalCurrency: currency,
    originalTax: checkedValue(record, "tax"),
    rate: conversion.rate,
    rateDate: conversion.rateDate,
    convertedTotal: conversion.convertedTotal,
    counted: trusted && !heldAsDuplicate,
    flags: [
      ...(record.declared === true ? [DECLARED_NOTE] : []),
      ...(record.mileage === undefined ? [] : [mileageNote(record.mileage, currency ?? "")]),
      ...(record.perDiem === undefined ? [] : [perDiemNote(record.perDiem, currency ?? "")]),
      ...(conversion.note === null ? [] : [conversion.note]),
      ...issues.map((issue) => issue.message),
    ],
    ...(heldAsDuplicate && trusted ? { exclusionReason: duplicate.reason } : {}),
    ...(record.ocrWords === undefined
      ? {}
      : { taxIds: findTaxIds(record.ocrWords.map((word) => word.text).join(" ")) }),
    ...(record.billableTo === undefined ? {} : { billableTo: record.billableTo }),
  };
}

function rateFor(
  record: ReceiptRecord,
  rates: ReadonlyMap<string, RateQuote>,
  reportCurrency: string,
): RateQuote | null {
  const currency = checkedValue(record, "currency");
  const date = checkedValue(record, "date");
  if (currency === null || date === null) {
    return null;
  }
  if (currency === reportCurrency) {
    return { base: currency, quote: reportCurrency, date, rate: "1" };
  }
  return rates.get(rateKey(currency, reportCurrency, date)) ?? null;
}

function toDuplicateCandidate(record: ReceiptRecord) {
  return {
    id: record.id,
    sha256: record.sha256,
    imageHash: record.imageHash,
    merchant: effectiveField(record, "merchant").value,
    date: checkedValue(record, "date"),
    total: checkedValue(record, "total"),
    currency: checkedValue(record, "currency"),
  };
}

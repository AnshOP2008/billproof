/**
 * The Q&A agent's tools. The model only chooses which receipts and which grouping; every sum,
 * count and ranking is done here in exact decimal arithmetic, and every result names the
 * receipts it came from so the answer can link to them.
 */
import Decimal from "decimal.js";
import { z } from "zod";
import { sumAmounts, toMoneyString } from "../money/money";
import { merchantSimilarity, normaliseMerchant } from "../receipt/duplicates";
import { CATEGORIES } from "../receipt/types";
import { weekStart } from "../shared/dates";
import type { AskRow } from "./api";

const MAX_LISTED = 25;
const MERCHANT_MATCH = 0.75;

export const receiptFilterSchema = z.object({
  merchant: z.string().max(80).optional().describe("Part of the merchant name"),
  category: z.enum(CATEGORIES).optional(),
  from: z.iso.date().optional().describe("First date to include, YYYY-MM-DD"),
  to: z.iso.date().optional().describe("Last date to include, YYYY-MM-DD"),
  paidBy: z.string().max(80).optional().describe("Name of the person who paid"),
  includeUncounted: z
    .boolean()
    .optional()
    .describe("Also include receipts left out of the report total (default false)"),
});
export type ReceiptFilter = z.infer<typeof receiptFilterSchema>;

export const sumInputSchema = receiptFilterSchema.extend({
  groupBy: z.enum(["none", "category", "merchant", "week", "month", "paidBy"]).optional(),
});
export type SumInput = z.infer<typeof sumInputSchema>;

export const rankInputSchema = receiptFilterSchema.extend({
  order: z.enum(["largest", "smallest", "latest", "earliest"]),
  limit: z.number().int().min(1).max(10).optional(),
});
export type RankInput = z.infer<typeof rankInputSchema>;

function matchesMerchant(merchant: string | null, wanted: string): boolean {
  if (merchant === null) {
    return false;
  }
  const name = normaliseMerchant(merchant);
  const query = normaliseMerchant(wanted);
  return name.includes(query) || merchantSimilarity(merchant, wanted) >= MERCHANT_MATCH;
}

function inDateRange(date: string | null, from?: string, to?: string): boolean {
  if (from === undefined && to === undefined) {
    return true;
  }
  return date !== null && (from === undefined || date >= from) && (to === undefined || date <= to);
}

export function filterRows(rows: readonly AskRow[], filter: ReceiptFilter): AskRow[] {
  return rows.filter(
    (row) =>
      (filter.includeUncounted === true || row.counted) &&
      (filter.merchant === undefined || matchesMerchant(row.merchant, filter.merchant)) &&
      (filter.category === undefined || row.category === filter.category) &&
      (filter.paidBy === undefined ||
        row.paidBy?.toLowerCase() === filter.paidBy.trim().toLowerCase()) &&
      inDateRange(row.date, filter.from, filter.to),
  );
}

function brief(row: AskRow) {
  return {
    id: row.id,
    merchant: row.merchant,
    date: row.date,
    category: row.category,
    amount: row.amount,
    original: row.originalAmount === null ? null : `${row.originalAmount} ${row.originalCurrency}`,
    counted: row.counted,
  };
}

export function listReceipts(rows: readonly AskRow[], filter: ReceiptFilter) {
  const matched = filterRows(rows, filter);
  return { count: matched.length, receipts: matched.slice(0, MAX_LISTED).map(brief) };
}

function groupKey(row: AskRow, groupBy: NonNullable<SumInput["groupBy"]>): string {
  switch (groupBy) {
    case "category":
      return row.category ?? "other";
    case "merchant":
      return row.merchant ?? "Unknown merchant";
    case "week":
      return row.date === null ? "undated" : `week of ${weekStart(row.date)}`;
    case "month":
      return row.date?.slice(0, 7) ?? "undated";
    case "paidBy":
      return row.paidBy ?? "not set";
    case "none":
      return "all";
  }
}

type GroupTotal = { key: string; total: string; count: number; receiptIds: string[] };

function groupTotals(
  priced: readonly AskRow[],
  groupBy: NonNullable<SumInput["groupBy"]>,
  currency: string,
): GroupTotal[] {
  const groups = new Map<string, AskRow[]>();
  for (const row of priced) {
    const key = groupKey(row, groupBy);
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups].map(([key, group]) => ({
    key,
    total: toMoneyString(sumAmounts(group.flatMap((row) => row.amount ?? [])), currency),
    count: group.length,
    receiptIds: group.map((row) => row.id),
  }));
}

export function sumReceipts(rows: readonly AskRow[], input: SumInput, currency: string) {
  const matched = filterRows(rows, input);
  const priced = matched.filter((row) => row.amount !== null);
  const amounts = priced.flatMap((row) => row.amount ?? []);
  const groupBy = input.groupBy ?? "none";
  return {
    currency,
    total: toMoneyString(sumAmounts(amounts), currency),
    count: priced.length,
    average: priced.length === 0 ? null : averageOf(amounts, currency),
    withoutAmount: matched.length - priced.length,
    groups:
      groupBy === "none"
        ? []
        : groupTotals(priced, groupBy, currency).map(({ key, total, count }) => ({
            key,
            total,
            count,
          })),
    receiptIds: priced.map((row) => row.id),
    otherCategories: priced.length === 0 ? otherCategories(rows, input, currency) : [],
  };
}

/**
 * When a category filter finds nothing, what the other categories in the same period come to,
 * so "travel in March" on a trip of taxis and a hotel is not a dead end. Each total is still
 * computed here, with the receipts that make it up.
 */
function otherCategories(rows: readonly AskRow[], input: SumInput, currency: string): GroupTotal[] {
  if (input.category === undefined) {
    return [];
  }
  const samePeriod: SumInput = { ...input };
  delete samePeriod.category;
  const priced = filterRows(rows, samePeriod).filter((row) => row.amount !== null);
  return groupTotals(priced, "category", currency);
}

function averageOf(values: readonly string[], currency: string): string {
  return toMoneyString(sumAmounts(values).dividedBy(values.length), currency);
}

export function rankReceipts(rows: readonly AskRow[], input: RankInput) {
  const matched = filterRows(rows, input).filter((row) =>
    input.order === "largest" || input.order === "smallest"
      ? row.amount !== null
      : row.date !== null,
  );
  const sorted = matched.toSorted((first, second) => compareRows(first, second, input.order));
  return { receipts: sorted.slice(0, input.limit ?? 3).map(brief) };
}

function compareRows(first: AskRow, second: AskRow, order: RankInput["order"]): number {
  switch (order) {
    case "largest":
      return new Decimal(second.amount ?? 0).comparedTo(first.amount ?? 0);
    case "smallest":
      return new Decimal(first.amount ?? 0).comparedTo(second.amount ?? 0);
    case "latest":
      return (second.date ?? "").localeCompare(first.date ?? "");
    case "earliest":
      return (first.date ?? "").localeCompare(second.date ?? "");
  }
}

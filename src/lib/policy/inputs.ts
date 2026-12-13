/**
 * Each report row as the policy checker sees it: amount in the report currency and its items.
 * A per diem is left out: it is the company's own daily rate, already capped per day, and its
 * whole amount sits on its first day, so a daily meal limit would misread it as one big meal day.
 */
import type { ReceiptRecord } from "../pipeline/record";
import { headcount } from "../receipt/attendees";
import { nightsOnReceipt } from "../receipt/nights";
import type { ReportRow } from "../report/totals";
import type { PolicyReceipt } from "./evaluate";

export function policyReceiptsFrom(
  records: readonly ReceiptRecord[],
  rows: readonly ReportRow[],
): PolicyReceipt[] {
  const byId = new Map(records.map((record) => [record.id, record]));
  return rows.flatMap((row) => {
    const record = byId.get(row.id);
    if (record?.perDiem !== undefined) {
      return [];
    }
    const lineItems = (record?.read?.lineItems ?? []).map((item) => ({
      description: item.description,
      amount: item.amount,
    }));
    const nights = nightsOnReceipt(lineItems);
    const receipt: PolicyReceipt = {
      id: row.id,
      category: row.category,
      convertedTotal: row.counted ? row.convertedTotal : null,
      headcount: headcount(record?.sharedBy ?? [], record?.attendees),
      lineItems,
      ...(nights === null ? {} : { nights }),
      ...(row.date === null ? {} : { date: row.date }),
    };
    return [receipt];
  });
}

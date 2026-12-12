/** Each report row as the policy checker sees it: amount in the report currency and its items. */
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
  return rows.map((row) => {
    const record = byId.get(row.id);
    const lineItems = (record?.read?.lineItems ?? []).map((item) => ({
      description: item.description,
      amount: item.amount,
    }));
    const nights = nightsOnReceipt(lineItems);
    return {
      id: row.id,
      category: row.category,
      convertedTotal: row.counted ? row.convertedTotal : null,
      headcount: headcount(record?.sharedBy ?? [], record?.attendees),
      lineItems,
      ...(nights === null ? {} : { nights }),
      ...(row.date === null ? {} : { date: row.date }),
    };
  });
}

/**
 * Costs to bill on to a client. A freelancer or agency marks a receipt "bill to <client>"; the
 * report then shows, per client, what to put on the next invoice. Only counted receipts are
 * added, in exact decimals and in the report currency, so the amount matches the report.
 */
import Decimal from "decimal.js";
import { toMoneyString } from "../money/money";
import { failure, success, type Result } from "../shared/result";
import type { ReportRow } from "./totals";

const MAX_CLIENT_LENGTH = 60;

/** A typed client name, tidied; empty text clears the mark (null). */
export function parseClient(text: string): Result<string | null> {
  const client = text.replace(/\s+/g, " ").trim();
  if (client === "") {
    return success(null);
  }
  if (client.length > MAX_CLIENT_LENGTH) {
    return failure(`Client: at most ${String(MAX_CLIENT_LENGTH)} characters`);
  }
  return success(client);
}

export interface BillableTotal {
  readonly client: string;
  readonly amount: string;
  readonly receipts: number;
}

/** What to bill each client, from counted receipts only, clients in alphabetical order. */
export function billableByClient(rows: readonly ReportRow[], currency: string): BillableTotal[] {
  const sums = new Map<string, { amount: Decimal; receipts: number }>();
  for (const row of rows) {
    if (row.billableTo === undefined || !row.counted || row.convertedTotal === null) {
      continue;
    }
    const sum = sums.get(row.billableTo) ?? { amount: new Decimal(0), receipts: 0 };
    sums.set(row.billableTo, {
      amount: sum.amount.plus(row.convertedTotal),
      receipts: sum.receipts + 1,
    });
  }
  return [...sums.entries()]
    .sort(([first], [second]) => first.localeCompare(second))
    .map(([client, sum]) => ({
      client,
      amount: toMoneyString(sum.amount, currency),
      receipts: sum.receipts,
    }));
}

/** "Bill to Acme GmbH: 120.40 EUR (3 receipts)" for the PDF. */
export function billableLine(total: BillableTotal, currency: string): string {
  const receipts = total.receipts === 1 ? "1 receipt" : `${String(total.receipts)} receipts`;
  return `Bill to ${total.client}: ${total.amount} ${currency} (${receipts})`;
}

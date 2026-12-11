/**
 * Runs receipts through the agent two at a time: fast enough for a pile of receipts, gentle
 * enough for the free AI quotas. Ids already queued or running are not added twice.
 */
import { runReceipt } from "./run-receipt";

const CONCURRENCY = 2;
const waiting: string[] = [];
const active = new Set<string>();

export function enqueueReceipts(ids: readonly string[], reportCurrency: string): void {
  for (const id of ids) {
    if (!active.has(id) && !waiting.includes(id)) {
      waiting.push(id);
    }
  }
  pump(reportCurrency);
}

function pump(reportCurrency: string): void {
  while (active.size < CONCURRENCY && waiting.length > 0) {
    const id = waiting.shift();
    if (id === undefined) {
      return;
    }
    active.add(id);
    void runReceipt(id, reportCurrency)
      .catch((error: unknown) => {
        console.error("Receipt pipeline stopped unexpectedly", error);
      })
      .finally(() => {
        active.delete(id);
        pump(reportCurrency);
      });
  }
}

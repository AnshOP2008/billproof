/**
 * Where each receipt is in the agent's run, for the progress line and for picking up receipts
 * that were still waiting or running when the tab was closed.
 */
import type { ReceiptRecord, StepId, StepLog } from "./record";

export type ReceiptStage = "waiting" | "working" | "finished" | "stopped";

function step(record: ReceiptRecord, id: StepId): StepLog | undefined {
  return record.steps.find((entry) => entry.id === id);
}

export function receiptStage(record: ReceiptRecord): ReceiptStage {
  if (record.declared === true) {
    // Typed by hand: there is no photo to read, so the skipped AI read does not stop it.
    return "finished";
  }
  const quality = step(record, "quality");
  const read = step(record, "read");
  if (quality?.status === "failed" || read?.status === "failed" || read?.status === "skipped") {
    return "stopped";
  }
  if (step(record, "checks") !== undefined) {
    return "finished";
  }
  return record.steps.some((entry) => entry.status === "running") ? "working" : "waiting";
}

/** Receipts the agent has not finished; "working" ones are stale after a reload and run again. */
export function unfinishedIds(records: readonly ReceiptRecord[]): string[] {
  return records
    .filter((record) => {
      const stage = receiptStage(record);
      return stage === "waiting" || stage === "working";
    })
    .map((record) => record.id);
}

export interface Progress {
  readonly total: number;
  readonly done: number;
  readonly busy: boolean;
}

export function progressOf(records: readonly ReceiptRecord[]): Progress {
  const pending = unfinishedIds(records).length;
  return { total: records.length, done: records.length - pending, busy: pending > 0 };
}

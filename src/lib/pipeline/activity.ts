/**
 * The agent's live timeline: which step it is running now, and each step it has finished, in
 * the order it happened. Built only from the step logs already stored on each receipt, so the
 * timeline can never claim work that the records do not show.
 */
import { receiptTitle } from "./continuation";
import type { ReceiptRecord, StepId, StepStatus } from "./record";

/** The last status and detail seen for each receipt's step, keyed "receiptId:stepId". */
export type StepSnapshot = ReadonlyMap<string, string>;

export interface ActivityEvent {
  /** Unique within one timeline, for React keys. */
  readonly key: string;
  /** Local time the change was seen, as HH:MM:SS. */
  readonly at: string;
  readonly receiptId: string;
  readonly receipt: string;
  readonly step: StepId;
  readonly status: StepStatus;
  readonly detail: string;
}

export interface RunningStep {
  readonly receiptId: string;
  readonly receipt: string;
  readonly step: StepId;
  readonly detail: string;
}

/** The most events kept: enough to show a whole batch without growing without end. */
export const MAX_EVENTS = 60;

export function snapshotOf(records: readonly ReceiptRecord[]): Map<string, string> {
  const snapshot = new Map<string, string>();
  for (const record of records) {
    for (const step of record.steps) {
      snapshot.set(`${record.id}:${step.id}`, `${step.status}|${step.detail}`);
    }
  }
  return snapshot;
}

/** Every step whose status or detail changed since the snapshot, oldest first. */
export function newEvents(
  previous: StepSnapshot,
  records: readonly ReceiptRecord[],
  at: string,
): ActivityEvent[] {
  const events: ActivityEvent[] = [];
  for (const record of records) {
    for (const step of record.steps) {
      const id = `${record.id}:${step.id}`;
      const seen = `${step.status}|${step.detail}`;
      if (step.status === "pending" || previous.get(id) === seen) {
        continue;
      }
      events.push({
        key: `${id}:${seen}:${at}`,
        at,
        receiptId: record.id,
        receipt: receiptTitle(record),
        step: step.id,
        status: step.status,
        detail: step.detail,
      });
    }
  }
  return events;
}

/** Puts the newest events first and keeps at most MAX_EVENTS. */
export function appendEvents(
  timeline: readonly ActivityEvent[],
  events: readonly ActivityEvent[],
): ActivityEvent[] {
  return [...[...events].reverse(), ...timeline].slice(0, MAX_EVENTS);
}

/** The steps the agent is running at this moment, across every receipt. */
export function runningSteps(records: readonly ReceiptRecord[]): RunningStep[] {
  return records.flatMap((record) =>
    record.steps
      .filter((step) => step.status === "running")
      .map((step) => ({
        receiptId: record.id,
        receipt: receiptTitle(record),
        step: step.id,
        detail: step.detail,
      })),
  );
}

export function clockTime(date: Date): string {
  return [date.getHours(), date.getMinutes(), date.getSeconds()]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

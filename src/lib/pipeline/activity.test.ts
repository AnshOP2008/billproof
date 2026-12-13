import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  MAX_EVENTS,
  appendEvents,
  clockTime,
  newEvents,
  runningSteps,
  snapshotOf,
  type ActivityEvent,
} from "./activity";
import { readRecord } from "./fixtures";
import type { StepLog } from "./record";

const withSteps = (id: string, steps: StepLog[]) => readRecord(id, {}, { steps });
const reading: StepLog = { id: "read", status: "running", detail: "Reading…" };
const readDone: StepLog = { id: "read", status: "done", detail: "Read by Gemini" };
const quality: StepLog = { id: "quality", status: "done", detail: "Sharp enough to read" };

describe("agent timeline", () => {
  it("reports each step once, when its status or detail changes", () => {
    const first = [withSteps("a", [quality, reading])];
    const started = newEvents(new Map(), first, "10:00:01");
    expect(started.map((event) => [event.receipt, event.step, event.status])).toEqual([
      ["a.jpg", "quality", "done"],
      ["a.jpg", "read", "running"],
    ]);

    const second = [withSteps("a", [quality, readDone])];
    const finished = newEvents(snapshotOf(first), second, "10:00:04");
    expect(finished).toHaveLength(1);
    expect(finished[0]).toMatchObject({ step: "read", status: "done", detail: "Read by Gemini" });
    expect(newEvents(snapshotOf(second), second, "10:00:05")).toEqual([]);
  });

  it("leaves out steps that have not started", () => {
    const records = [withSteps("a", [{ id: "convert", status: "pending", detail: "" }])];
    expect(newEvents(new Map(), records, "10:00:00")).toEqual([]);
  });

  it("names what is running right now across every receipt", () => {
    const records = [withSteps("a", [quality, reading]), withSteps("b", [quality, readDone])];
    expect(runningSteps(records)).toEqual([
      { receiptId: "a", receipt: "a.jpg", step: "read", detail: "Reading…" },
    ]);
  });

  it("puts the newest first and never keeps more than the cap", () => {
    const event = (index: number): ActivityEvent => ({
      key: String(index),
      at: "10:00:00",
      receiptId: "a",
      receipt: "a.jpg",
      step: "read",
      status: "done",
      detail: "",
    });
    fc.assert(
      fc.property(fc.nat(100), fc.nat(100), (kept, added) => {
        const timeline = Array.from({ length: Math.min(kept, MAX_EVENTS) }, (_, i) => event(i));
        const fresh = Array.from({ length: added }, (_, i) => event(1000 + i));
        const next = appendEvents(timeline, fresh);
        expect(next).toHaveLength(Math.min(timeline.length + added, MAX_EVENTS));
        if (added > 0) {
          expect(next[0]?.key).toBe(String(1000 + added - 1));
        }
      }),
    );
  });

  it("writes the time as HH:MM:SS", () => {
    expect(clockTime(new Date(2026, 11, 13, 9, 5, 7))).toBe("09:05:07");
  });
});

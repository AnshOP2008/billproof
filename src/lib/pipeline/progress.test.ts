import { describe, expect, it } from "vitest";
import { readRecord } from "./fixtures";
import { progressOf, receiptStage, unfinishedIds } from "./progress";
import type { StepLog } from "./record";

const withSteps = (id: string, steps: StepLog[]) => readRecord(id, {}, { steps });

describe("receipt progress", () => {
  const waiting = withSteps("w", [{ id: "quality", status: "done", detail: "" }]);
  const working = withSteps("r", [
    { id: "quality", status: "done", detail: "" },
    { id: "read", status: "running", detail: "" },
  ]);
  const finished = withSteps("f", [
    { id: "quality", status: "done", detail: "" },
    { id: "checks", status: "done", detail: "" },
  ]);
  const unopened = withSteps("u", [{ id: "quality", status: "failed", detail: "Too big" }]);
  const readFailed = withSteps("x", [{ id: "read", status: "failed", detail: "" }]);
  const skipped = withSteps("s", [{ id: "read", status: "skipped", detail: "" }]);

  it("names each stage", () => {
    expect(receiptStage(waiting)).toBe("waiting");
    expect(receiptStage(working)).toBe("working");
    expect(receiptStage(finished)).toBe("finished");
    expect(receiptStage(unopened)).toBe("stopped");
    expect(receiptStage(readFailed)).toBe("stopped");
    expect(receiptStage(skipped)).toBe("stopped");
  });

  it("resumes only receipts the agent has not finished or given up on", () => {
    const all = [waiting, working, finished, unopened, readFailed, skipped];
    expect(unfinishedIds(all)).toEqual(["w", "r"]);
    expect(progressOf(all)).toEqual({ total: 6, done: 4, busy: true });
    expect(progressOf([finished])).toEqual({ total: 1, done: 1, busy: false });
  });
});

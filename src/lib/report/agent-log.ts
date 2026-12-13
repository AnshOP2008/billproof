/**
 * The agent's own record of each receipt for the PDF: every step it ran, in order, with what
 * it found (which model read it, what the cross-check said, which rate). Taken straight from
 * the step logs stored on each receipt, so the paper shows the same checks as the screen.
 */
import { STEP_IDS, type StepId, type StepLog, type StepStatus } from "../pipeline/record";
import type { ReportRow } from "./totals";

/** Each receipt's stored steps, by receipt id. */
export type AgentSteps = ReadonlyMap<string, readonly StepLog[]>;

export interface AgentLogLine {
  readonly title: string;
  readonly step: string;
  readonly result: string;
  readonly detail: string;
}

const STEP_LABELS: Readonly<Record<StepId, string>> = {
  quality: "Image quality",
  read: "AI read",
  verify: "Verify",
  convert: "Currency",
  checks: "Report checks",
};

const RESULT_LABELS: Readonly<Record<StepStatus, string>> = {
  pending: "Waiting",
  running: "Running",
  done: "Done",
  warning: "Needs a look",
  failed: "Failed",
  skipped: "Skipped",
};

/** One line per step the agent started, receipt by receipt in report order. */
export function agentLogLines(
  rows: readonly ReportRow[],
  steps: AgentSteps,
  titles: ReadonlyMap<string, string>,
): AgentLogLine[] {
  return rows.flatMap((row) => {
    const logged = new Map((steps.get(row.id) ?? []).map((step) => [step.id, step]));
    return STEP_IDS.flatMap((id) => {
      const step = logged.get(id);
      if (step === undefined || step.status === "pending") {
        return [];
      }
      return [
        {
          title: titles.get(row.id) ?? row.id,
          step: STEP_LABELS[id],
          result: RESULT_LABELS[step.status],
          detail: step.detail,
        },
      ];
    });
  });
}

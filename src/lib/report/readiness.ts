/**
 * "Ready to file?": everything still to chase before the report goes out, grouped by receipt so
 * each line can jump to the card that fixes it. Empty means the report is ready.
 */
import type { Issue } from "../pipeline/issues";
import type { ReportDetails } from "./details";
import type { ReportRow } from "./totals";

export interface ChaseItem {
  readonly receiptId: string;
  readonly title: string;
  readonly problems: readonly string[];
}

export interface Readiness {
  readonly ready: boolean;
  readonly receipts: readonly ChaseItem[];
  readonly general: readonly string[];
  readonly count: number;
}

export interface ReadinessInput {
  readonly rows: readonly ReportRow[];
  readonly issues: ReadonlyMap<string, readonly Issue[]>;
  readonly policyFlags: ReadonlyMap<string, readonly string[]>;
  readonly auditNotes: ReadonlyMap<string, readonly string[]>;
  readonly titles: ReadonlyMap<string, string>;
  readonly details: ReportDetails;
}

export function readiness(input: ReadinessInput): Readiness {
  const receipts: ChaseItem[] = [];
  for (const row of input.rows) {
    const problems = [
      ...(input.issues.get(row.id) ?? []).map((issue) => issue.message),
      ...(input.policyFlags.get(row.id) ?? []).map((flag) => `Policy: ${flag}`),
      ...(input.auditNotes.get(row.id) ?? []).map((note) => `Audit: ${note}`),
    ];
    if (problems.length === 0 && !row.counted) {
      problems.push("Not in the total yet: confirm the amount");
    }
    if (problems.length > 0) {
      receipts.push({ receiptId: row.id, title: input.titles.get(row.id) ?? row.id, problems });
    }
  }
  const general: string[] = [];
  if (input.rows.length === 0) {
    general.push("Add at least one receipt");
  }
  if (input.details.preparedBy === "") {
    general.push("Add your name in Report details");
  }
  if (input.details.purpose === "") {
    general.push("Add the purpose in Report details");
  }
  const count = receipts.reduce((sum, item) => sum + item.problems.length, 0) + general.length;
  return { ready: count === 0, receipts, general, count };
}

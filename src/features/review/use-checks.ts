"use client";
/**
 * Everything checked on top of the report: policy flags, audit notes, the report details with
 * the budget, and the "ready to file" checklist. Recomputed on every change, like the report.
 */
import { useLiveQuery } from "dexie-react-hooks";
import { readDetails } from "@/features/details/details-store";
import { readPolicy } from "@/features/policy/policy-store";
import type { Report } from "@/lib/pipeline/build-report";
import type { ReceiptRecord } from "@/lib/pipeline/record";
import { evaluatePolicies, messagesByReceipt } from "@/lib/policy/evaluate";
import { policyReceiptsFrom } from "@/lib/policy/inputs";
import { perDiemOverlap, type PerDiemDays } from "@/lib/pipeline/per-diem";
import { auditNotes, reportLastDay } from "@/lib/receipt/audit";
import { advanceSettlement, budgetStatus, type ReportDetails } from "@/lib/report/details";
import { readiness, type Readiness } from "@/lib/report/readiness";
import type { StoredPolicy } from "@/features/policy/policy-store";
import type { AdvanceSettlement, BudgetStatus } from "@/lib/report/details";

const NO_POLICY: StoredPolicy = { text: "", rules: [] };

export interface Checks {
  readonly policy: StoredPolicy;
  readonly violationCount: number;
  readonly policyFlags: ReadonlyMap<string, readonly string[]>;
  readonly audit: ReadonlyMap<string, readonly string[]>;
  /** Undefined until read from storage, so the form starts with the saved values. */
  readonly details: ReportDetails | undefined;
  readonly budget: BudgetStatus | null;
  readonly advance: AdvanceSettlement | null;
  readonly readiness: Readiness | null;
}

export function useChecks(
  records: readonly ReceiptRecord[],
  report: Report,
  currency: string,
  titles: ReadonlyMap<string, string>,
): Checks {
  const policy = useLiveQuery(readPolicy) ?? NO_POLICY;
  const details = useLiveQuery(readDetails);
  const violations = evaluatePolicies(
    policy.rules,
    policyReceiptsFrom(records, report.rows),
    currency,
  );
  const policyFlags = messagesByReceipt(violations);
  const declared = new Set(
    records.filter((record) => record.declared === true).map((record) => record.id),
  );
  const perDiems: PerDiemDays[] = records.flatMap((record) =>
    record.perDiem === undefined ? [] : [record.perDiem],
  );
  const audit = auditNotes(
    report.rows.map((row) => ({
      declared: declared.has(row.id),
      mealOnPerDiemDay:
        row.category === "meals" &&
        row.date !== null &&
        !row.flags.some((flag) => flag.startsWith("Per diem:")) &&
        perDiemOverlap(row.date, perDiems),
      id: row.id,
      title: titles.get(row.id) ?? row.id,
      merchant: row.merchant,
      date: row.date,
      ...provenanceOf(records, row.id),
      ...(row.taxIds === undefined
        ? {}
        : {
            taxIds: {
              ids: row.taxIds,
              currency: row.originalCurrency,
              hasTax: row.originalTax !== null && Number(row.originalTax) > 0,
            },
          }),
      ...(row.originalTotal !== null && row.originalTax !== null && row.originalCurrency !== null
        ? {
            tax: {
              total: row.originalTotal,
              amount: row.originalTax,
              currency: row.originalCurrency,
            },
          }
        : {}),
    })),
    report.duplicates,
    {
      start: details?.tripStart ?? "",
      end: details?.tripEnd ?? "",
      asOf: reportLastDay(details?.tripEnd ?? "", report.rows),
    },
  );
  return {
    policy,
    violationCount: violations.length,
    policyFlags,
    audit,
    details,
    budget:
      details === undefined
        ? null
        : budgetStatus(report.totals.grandTotal, details.budget, currency),
    advance:
      details === undefined
        ? null
        : advanceSettlement(report.totals.grandTotal, details.advance, currency),
    readiness:
      details === undefined
        ? null
        : readiness({
            rows: report.rows,
            issues: report.issues,
            policyFlags,
            auditNotes: audit,
            titles,
            details,
          }),
  };
}

function provenanceOf(records: readonly ReceiptRecord[], id: string) {
  const hints = records.find((record) => record.id === id)?.provenance ?? [];
  return hints.length > 0 ? { provenance: hints } : {};
}

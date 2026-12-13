"use client";
/**
 * "Compared with last month": each category of this report against the newest past report in
 * the same currency. The past report is rebuilt from its saved receipts and the stored exchange
 * rates, the same way as the report on screen, so both sides are counted by the same rules.
 */
import { useLiveQuery } from "dexie-react-hooks";
import { useMemo } from "react";
import { db } from "@/features/intake/db";
import { newestFirst } from "@/lib/history/archive";
import { buildReport } from "@/lib/pipeline/build-report";
import { CATEGORY_LABELS } from "@/lib/receipt/types";
import { compareCategories, describeChange } from "@/lib/report/compare";
import type { ReportTotals } from "@/lib/report/totals";

interface ComparePanelProps {
  readonly totals: ReportTotals;
}

const DIRECTION_CLASS = {
  up: "text-red-800 dark:text-red-300",
  down: "text-green-800 dark:text-green-300",
  same: "text-muted",
} as const;

export function ComparePanel({ totals }: ComparePanelProps) {
  const archives = useLiveQuery(() => db.archives.toArray());
  const storedRates = useLiveQuery(() => db.rates.toArray());

  const previous = useMemo(() => {
    const archive = newestFirst(archives ?? []).find((past) => past.currency === totals.currency);
    if (archive === undefined) {
      return null;
    }
    const rates = new Map((storedRates ?? []).map((entry) => [entry.key, entry.quote]));
    const report = buildReport(archive.receipts, rates, archive.currency);
    return { name: archive.name, byCategory: report.totals.byCategory };
  }, [archives, storedRates, totals.currency]);

  if (previous === null) {
    return null;
  }
  const changes = compareCategories(totals.byCategory, previous.byCategory);
  return (
    <section
      data-tour="compare"
      aria-labelledby="compare-heading"
      className="rounded-xl border border-neutral-300 p-4 dark:border-neutral-700"
    >
      <h2 id="compare-heading" className="text-lg font-semibold">
        Compared with {previous.name}
      </h2>
      <p className="text-muted text-sm">
        Each category of this report against your last past report in {totals.currency}.
      </p>
      <ul className="mt-2 space-y-1 text-sm">
        {changes.map((change) => (
          <li key={change.category} className="flex justify-between gap-4">
            <span>
              {CATEGORY_LABELS[change.category]}{" "}
              <span className={`font-semibold ${DIRECTION_CLASS[change.direction]}`}>
                {describeChange(change)}
              </span>
            </span>
            <span className="text-muted tabular-nums">
              {change.before} → {change.now}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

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
import { useT } from "@/features/i18n/language";
import { changeKey, changePercent, compareCategories } from "@/lib/report/compare";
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
  const t = useT();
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
    <section data-tour="compare" aria-labelledby="compare-heading" className="surface-card p-4">
      <h2 id="compare-heading" className="text-lg font-semibold">
        {t("compare.heading", { name: previous.name })}
      </h2>
      <p className="text-muted text-sm">{t("compare.help", { currency: totals.currency })}</p>
      <ul className="mt-2 space-y-1 text-sm">
        {changes.map((change) => (
          <li key={change.category} className="flex justify-between gap-4">
            <span>
              {t(`category.${change.category}`)}{" "}
              <span className={`font-semibold ${DIRECTION_CLASS[change.direction]}`}>
                {t(changeKey(change), { percent: changePercent(change) })}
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

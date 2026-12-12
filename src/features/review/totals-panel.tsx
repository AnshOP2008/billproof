/**
 * The report's totals, recomputed on every change. What is left out is listed with the reason,
 * so nothing silently disappears from the report.
 */
import { CATEGORY_LABELS, type Category } from "@/lib/receipt/types";
import type { BudgetStatus } from "@/lib/report/details";
import type { ReportRow, ReportTotals } from "@/lib/report/totals";

interface TotalsPanelProps {
  readonly totals: ReportTotals;
  readonly rows: readonly ReportRow[];
  readonly titles: ReadonlyMap<string, string>;
  readonly budget: BudgetStatus | null;
}

export function TotalsPanel({ totals, rows, titles, budget }: TotalsPanelProps) {
  const categories = Object.entries(totals.byCategory).filter(
    (entry): entry is [Category, string] => entry[1] !== undefined,
  );
  return (
    <section
      data-tour="totals"
      aria-labelledby="totals-heading"
      className="rounded-xl border border-neutral-300 p-4 dark:border-neutral-700"
    >
      <h2 id="totals-heading" className="text-lg font-semibold">
        Report total
      </h2>
      <p className="mt-1 text-3xl font-bold tabular-nums" aria-live="polite">
        {totals.grandTotal} {totals.currency}
      </p>
      <p className="text-muted text-sm">
        From {totals.countedRows} of {rows.length} receipt{rows.length === 1 ? "" : "s"}, each
        converted at the rate for its own date.
      </p>
      {budget === null ? null : (
        <p
          className={`mt-2 text-sm font-semibold ${budget.over ? "text-red-800 dark:text-red-300" : "text-green-800 dark:text-green-300"}`}
        >
          {budget.over
            ? `Over the ${budget.budget} ${totals.currency} budget by ${budget.left}`
            : `${budget.percent}% of the ${budget.budget} ${totals.currency} budget used, ${budget.left} left`}
        </p>
      )}
      {categories.length > 0 ? (
        <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
          {categories.map(([category, amount]) => (
            <div key={category} className="contents">
              <dt>{CATEGORY_LABELS[category]}</dt>
              <dd className="text-right tabular-nums">{amount}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {totals.excludedRows.length > 0 ? (
        <div className="mt-4">
          <h3 className="font-semibold">Not counted yet ({totals.excludedRows.length})</h3>
          <ul className="mt-1 space-y-1 text-sm">
            {totals.excludedRows.map((excluded) => (
              <li key={excluded.id}>
                <a href={`#receipt-${excluded.id}`} className="underline underline-offset-2">
                  {titles.get(excluded.id) ?? "Receipt"}
                </a>
                : {excluded.reason}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

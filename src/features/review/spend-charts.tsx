/**
 * Spend by category and by week, as simple bar charts. One series each, so one hue and no
 * legend; every bar carries its value as text, and the totals panel is the table view.
 */
import { toBars, type Bar } from "@/lib/report/bars";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/receipt/types";
import type { ReportTotals } from "@/lib/report/totals";

export function SpendCharts({ totals }: { readonly totals: ReportTotals }) {
  const byCategory = toBars(
    CATEGORIES.flatMap((category) => {
      const amount = totals.byCategory[category];
      return amount === undefined ? [] : [{ label: CATEGORY_LABELS[category], amount }];
    }),
  );
  const byWeek = toBars(
    Object.entries(totals.byWeek).map(([week, amount]) => ({
      label: week === "undated" ? "Undated" : `Week of ${week}`,
      amount,
    })),
  );
  if (byCategory.length === 0) {
    return null;
  }
  return (
    <section
      data-tour="charts"
      aria-labelledby="charts-heading"
      className="rounded-xl border border-neutral-300 p-4 dark:border-neutral-700"
    >
      <h2 id="charts-heading" className="text-lg font-semibold">
        Where the money went ({totals.currency}, counted receipts)
      </h2>
      <BarList title="By category" bars={byCategory} currency={totals.currency} />
      <BarList title="By week" bars={byWeek} currency={totals.currency} />
    </section>
  );
}

function BarList({
  title,
  bars,
  currency,
}: {
  title: string;
  bars: readonly Bar[];
  currency: string;
}) {
  return (
    <figure className="mt-3">
      <figcaption className="text-sm font-semibold">{title}</figcaption>
      <ul className="mt-1 space-y-1.5">
        {bars.map((bar) => (
          <li key={bar.label} title={`${bar.label}: ${bar.amount} ${currency}`} className="text-xs">
            <div className="flex justify-between gap-2">
              <span>{bar.label}</span>
              <span className="tabular-nums">{bar.amount}</span>
            </div>
            <div
              className="mt-0.5 h-2.5 rounded-sm bg-neutral-200 dark:bg-neutral-800"
              aria-hidden="true"
            >
              <div
                className="h-full rounded-r bg-blue-700 dark:bg-blue-400"
                style={{ width: `${bar.percent}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </figure>
  );
}

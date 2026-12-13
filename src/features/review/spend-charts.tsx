/**
 * Spend by category and by week, as simple bar charts. One series each, so one hue and no
 * legend; every bar carries its value as text, and the totals panel is the table view.
 */
import { toBars, type Bar } from "@/lib/report/bars";
import { useT } from "@/features/i18n/language";
import { CATEGORIES } from "@/lib/receipt/types";
import type { ReportTotals } from "@/lib/report/totals";

export function SpendCharts({ totals }: { readonly totals: ReportTotals }) {
  const t = useT();
  const byCategory = toBars(
    CATEGORIES.flatMap((category) => {
      const amount = totals.byCategory[category];
      return amount === undefined ? [] : [{ label: t(`category.${category}`), amount }];
    }),
  );
  const byWeek = toBars(
    Object.entries(totals.byWeek).map(([week, amount]) => ({
      label: week === "undated" ? t("charts.undated") : t("charts.weekOf", { week }),
      amount,
    })),
  );
  if (byCategory.length === 0) {
    return null;
  }
  return (
    <section data-tour="charts" aria-labelledby="charts-heading" className="surface-card p-4">
      <h2 id="charts-heading" className="text-lg font-semibold">
        {t("charts.heading", { currency: totals.currency })}
      </h2>
      <BarList title={t("charts.byCategory")} bars={byCategory} currency={totals.currency} />
      <BarList title={t("charts.byWeek")} bars={byWeek} currency={totals.currency} />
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

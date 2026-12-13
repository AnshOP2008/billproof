/**
 * The report's totals, recomputed on every change. What is left out is listed with the reason,
 * so nothing silently disappears from the report.
 */
import { useT } from "@/features/i18n/language";
import type { Category } from "@/lib/receipt/types";
import type { AdvanceSettlement, BudgetStatus } from "@/lib/report/details";
import { billableByClient } from "@/lib/report/billable";
import { GstCreditBlock } from "./gst-credit-block";
import { AdvanceLine } from "./advance-line";
import type { ReportRow, ReportTotals } from "@/lib/report/totals";

interface TotalsPanelProps {
  readonly totals: ReportTotals;
  readonly rows: readonly ReportRow[];
  readonly titles: ReadonlyMap<string, string>;
  readonly budget: BudgetStatus | null;
  readonly advance: AdvanceSettlement | null;
}

export function TotalsPanel({ totals, rows, titles, budget, advance }: TotalsPanelProps) {
  const t = useT();
  const billable = billableByClient(rows, totals.currency);
  const categories = Object.entries(totals.byCategory).filter(
    (entry): entry is [Category, string] => entry[1] !== undefined,
  );
  return (
    <section data-tour="totals" aria-labelledby="totals-heading" className="surface-card p-4">
      <h2 id="totals-heading" className="text-lg font-semibold">
        {t("totals.heading")}
      </h2>
      <p className="mt-1 text-3xl font-bold tabular-nums" aria-live="polite">
        {totals.grandTotal} {totals.currency}
      </p>
      <p className="text-muted text-sm">
        {t("totals.from", { counted: totals.countedRows, count: rows.length })}
      </p>
      {budget === null ? null : (
        <p
          className={`mt-2 text-sm font-semibold ${budget.over ? "text-red-800 dark:text-red-300" : "text-green-800 dark:text-green-300"}`}
        >
          {budget.over
            ? t("totals.over", {
                budget: budget.budget,
                currency: totals.currency,
                left: budget.left,
              })
            : t("totals.used", {
                percent: budget.percent,
                budget: budget.budget,
                currency: totals.currency,
                left: budget.left,
              })}
        </p>
      )}
      {advance === null ? null : <AdvanceLine settlement={advance} currency={totals.currency} />}
      {categories.length > 0 ? (
        <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
          {categories.map(([category, amount]) => (
            <div key={category} className="contents">
              <dt>{t(`category.${category}`)}</dt>
              <dd className="text-right tabular-nums">{amount}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {billable.length > 0 ? (
        <div className="mt-3">
          <h3 className="font-semibold">{t("billable.heading")}</h3>
          <ul className="mt-1 space-y-1 text-sm">
            {billable.map((entry) => (
              <li key={entry.client} className="flex justify-between gap-4">
                <span>{entry.client}</span>
                <span className="tabular-nums">{entry.amount}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <GstCreditBlock rows={rows} titles={titles} />
      {totals.excludedRows.length > 0 ? (
        <div className="mt-4">
          <h3 className="font-semibold">
            {t("totals.notCounted", { count: totals.excludedRows.length })}
          </h3>
          <ul className="mt-1 space-y-1 text-sm">
            {totals.excludedRows.map((excluded) => (
              <li key={excluded.id}>
                <a href={`#receipt-${excluded.id}`} className="underline underline-offset-2">
                  {titles.get(excluded.id) ?? t("totals.receipt")}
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

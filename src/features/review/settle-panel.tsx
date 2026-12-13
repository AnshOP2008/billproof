/** The fewest payments that settle a shared trip, from each receipt's payer and sharers. */
import { useT } from "@/features/i18n/language";
import type { Report } from "@/lib/pipeline/build-report";
import { transfersFor, type Sharing } from "@/lib/report/summary";

interface SettlePanelProps {
  readonly report: Report;
  readonly sharing: ReadonlyMap<string, Sharing>;
}

export function SettlePanel({ report, sharing }: SettlePanelProps) {
  const t = useT();
  const shared = [...sharing.values()].some((entry) => entry.sharedBy.length > 0);
  if (!shared) {
    return null;
  }
  const transfers = transfersFor(report, sharing);
  return (
    <section data-tour="settle" aria-labelledby="settle-heading" className="surface-card p-4">
      <h2 id="settle-heading" className="text-lg font-semibold">
        {t("settle.heading")}
      </h2>
      {transfers.length === 0 ? (
        <p className="mt-1 text-sm">{t("settle.even")}</p>
      ) : (
        <ul className="mt-1 space-y-1 text-sm">
          {transfers.map((transfer) => (
            <li key={`${transfer.from}-${transfer.to}`}>
              {t("settle.pays", {
                from: transfer.from,
                to: transfer.to,
                amount: transfer.amount,
                currency: report.totals.currency,
              })}
            </li>
          ))}
        </ul>
      )}
      <p className="text-muted mt-2 text-xs">{t("settle.note")}</p>
    </section>
  );
}

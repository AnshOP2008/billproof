/** The fewest payments that settle a shared trip, from each receipt's payer and sharers. */
import type { Report } from "@/lib/pipeline/build-report";
import { transfersFor, type Sharing } from "@/lib/report/summary";

interface SettlePanelProps {
  readonly report: Report;
  readonly sharing: ReadonlyMap<string, Sharing>;
}

export function SettlePanel({ report, sharing }: SettlePanelProps) {
  const shared = [...sharing.values()].some((entry) => entry.sharedBy.length > 0);
  if (!shared) {
    return null;
  }
  const transfers = transfersFor(report, sharing);
  return (
    <section
      data-tour="settle"
      aria-labelledby="settle-heading"
      className="rounded-xl border border-neutral-300 p-4 dark:border-neutral-700"
    >
      <h2 id="settle-heading" className="text-lg font-semibold">
        Settle up
      </h2>
      {transfers.length === 0 ? (
        <p className="mt-1 text-sm">Everyone is even.</p>
      ) : (
        <ul className="mt-1 space-y-1 text-sm">
          {transfers.map((transfer) => (
            <li key={`${transfer.from}-${transfer.to}`}>
              <span className="font-semibold">{transfer.from}</span> pays{" "}
              <span className="font-semibold">{transfer.to}</span>{" "}
              <span className="tabular-nums">
                {transfer.amount} {report.totals.currency}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="text-muted mt-2 text-xs">
        Equal shares of counted receipts, in the fewest payments.
      </p>
    </section>
  );
}

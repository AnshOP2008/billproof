"use client";
/**
 * "GST input credit": on counted Indian bills, the GST that can be claimed (per seller GSTIN
 * with a correct check digit) and the GST that cannot, each linked to its receipt with why.
 */
import { useT } from "@/features/i18n/language";
import { gstCredit } from "@/lib/report/gst-credit";
import type { ReportRow } from "@/lib/report/totals";

interface GstCreditBlockProps {
  readonly rows: readonly ReportRow[];
  readonly titles: ReadonlyMap<string, string>;
}

export function GstCreditBlock({ rows, titles }: GstCreditBlockProps) {
  const t = useT();
  const credit = gstCredit(rows);
  if (credit === null) {
    return null;
  }
  return (
    <div className="mt-3">
      <h3 className="font-semibold">{t("gst.heading")}</h3>
      <p className="text-sm text-green-800 dark:text-green-300">
        {t("gst.claimable", { amount: credit.claimable, count: credit.claims.length })}
      </p>
      <ul className="text-muted text-xs">
        {credit.claims.map((claim) => (
          <li key={claim.gstin} className="font-mono">
            {claim.gstin}: {claim.gst}
          </li>
        ))}
      </ul>
      {credit.blocked.length === 0 ? null : (
        <>
          <p className="mt-1 text-sm text-red-800 dark:text-red-300">
            {t("gst.notClaimable", { amount: credit.notClaimable })}
          </p>
          <ul className="space-y-1 text-xs">
            {credit.blocked.map((entry) => (
              <li key={entry.id}>
                <a href={`#receipt-${entry.id}`} className="underline underline-offset-2">
                  {titles.get(entry.id) ?? t("totals.receipt")}
                </a>{" "}
                ({entry.gst}): {entry.reason}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

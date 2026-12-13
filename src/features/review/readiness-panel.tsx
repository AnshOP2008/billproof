/**
 * "Ready to file?": what is still to chase before the report goes out. Each receipt line jumps
 * to the card where it is fixed.
 */
import { useT } from "@/features/i18n/language";
import type { Readiness } from "@/lib/report/readiness";

export function ReadinessPanel({ readiness }: { readonly readiness: Readiness }) {
  const t = useT();
  return (
    <section data-tour="readiness" aria-labelledby="readiness-heading" className="surface-card p-4">
      <h2 id="readiness-heading" className="text-lg font-semibold">
        {t("readiness.heading")}
      </h2>
      {readiness.ready ? (
        <p className="mt-1 text-sm font-semibold text-green-800 dark:text-green-300">
          <span aria-hidden="true">✓ </span>
          {t("readiness.ready")}
        </p>
      ) : (
        <>
          <p className="mt-1 text-sm font-semibold text-amber-800 dark:text-amber-300">
            {t("readiness.count", { count: readiness.count })}
          </p>
          <ul lang="en" className="mt-2 space-y-2 text-sm">
            {readiness.general.map((item) => (
              <li key={item}>{item}</li>
            ))}
            {readiness.receipts.map((item) => (
              <li key={item.receiptId}>
                <a
                  href={`#receipt-${item.receiptId}`}
                  className="font-medium break-all underline underline-offset-2"
                >
                  {item.title}
                </a>
                <ul className="text-muted mt-0.5 list-disc pl-5">
                  {item.problems.map((problem) => (
                    <li key={problem}>{problem}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

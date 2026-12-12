/**
 * "Ready to file?": what is still to chase before the report goes out. Each receipt line jumps
 * to the card where it is fixed.
 */
import type { Readiness } from "@/lib/report/readiness";

export function ReadinessPanel({ readiness }: { readonly readiness: Readiness }) {
  return (
    <section
      data-tour="readiness"
      aria-labelledby="readiness-heading"
      className="rounded-xl border border-neutral-300 p-4 dark:border-neutral-700"
    >
      <h2 id="readiness-heading" className="text-lg font-semibold">
        Ready to file?
      </h2>
      {readiness.ready ? (
        <p className="mt-1 text-sm font-semibold text-green-800 dark:text-green-300">
          <span aria-hidden="true">✓ </span>Ready: every receipt is checked and counted.
        </p>
      ) : (
        <>
          <p className="mt-1 text-sm font-semibold text-amber-800 dark:text-amber-300">
            {readiness.count} thing{readiness.count === 1 ? "" : "s"} to chase before you file
          </p>
          <ul className="mt-2 space-y-2 text-sm">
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

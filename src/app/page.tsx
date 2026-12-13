import { Workspace } from "@/features/review/workspace";
import { ThemeSwitch } from "@/features/theme/theme-switch";

const PIPELINE_STEPS = [
  "Upload photos, PDFs and screenshots",
  "Check image quality",
  "Read each receipt with a vision model",
  "Verify every number in code",
  "Convert at each receipt's own exchange rate",
  "Flag duplicates, gaps and mismatched totals",
  "Review, correct and export",
] as const;

export default function HomePage() {
  return (
    <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">BillProof</h1>
        <ThemeSwitch />
      </div>
      <p className="mt-1 text-xl font-medium">
        A pile of receipts in, a checked expense report out.
      </p>
      <p className="text-muted mt-4 text-lg">
        Drop in a pile of receipts in any language and currency. The AI reads them, code checks
        every number, and you get an expense report that adds up.
      </p>
      <details className="mt-4">
        <summary className="cursor-pointer font-semibold">How it works</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-6">
          {PIPELINE_STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </details>
      <Workspace />
    </main>
  );
}

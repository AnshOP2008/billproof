"use client";
/** The page header (name, language and theme switches) and the short explanation under it. */
import { LanguageSwitch } from "@/features/i18n/language-switch";
import { useT } from "@/features/i18n/language";
import { ThemeSwitch } from "@/features/theme/theme-switch";

const STEPS = [
  "intro.step1",
  "intro.step2",
  "intro.step3",
  "intro.step4",
  "intro.step5",
  "intro.step6",
  "intro.step7",
] as const;

export function Intro() {
  const t = useT();
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">BillProof</h1>
        <div className="flex flex-wrap items-center gap-4">
          <LanguageSwitch />
          <ThemeSwitch />
        </div>
      </div>
      <p className="mt-1 text-xl font-medium">{t("intro.tagline")}</p>
      <p className="text-muted mt-4 text-lg">{t("intro.lead")}</p>
      <details className="mt-4">
        <summary className="cursor-pointer font-semibold">{t("intro.how")}</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-6">
          {STEPS.map((step) => (
            <li key={step}>{t(step)}</li>
          ))}
        </ol>
      </details>
    </>
  );
}

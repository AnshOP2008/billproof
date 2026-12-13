"use client";
/** The currency the whole report is totalled in. Each receipt keeps its own currency too. */
import { REPORT_CURRENCIES } from "@/lib/money/currencies";
import { useT } from "@/features/i18n/language";
import { setReportCurrency } from "./actions";

export function CurrencyPicker({ value }: { readonly value: string }) {
  const t = useT();
  return (
    <label data-tour="currency" className="flex items-center gap-2 text-sm font-semibold">
      {t("currency.label")}
      <select
        value={value}
        onChange={(event) => void setReportCurrency(event.currentTarget.value)}
        className="rounded-md border border-neutral-500 bg-white px-2 py-1.5 font-normal text-neutral-950 dark:bg-neutral-900 dark:text-neutral-50"
      >
        {REPORT_CURRENCIES.map((code) => (
          <option key={code} value={code}>
            {code}
          </option>
        ))}
      </select>
    </label>
  );
}

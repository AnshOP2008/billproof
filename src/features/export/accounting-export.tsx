"use client";
/** "For accounting software": the counted expenses as a QuickBooks or Xero import file. */
import { useState } from "react";
import { accountingCsv, type AccountingFormat, type DateOrder } from "@/lib/report/accounting";
import type { ReportRow } from "@/lib/report/totals";
import { localIsoDate } from "@/lib/shared/dates";
import { useT } from "@/features/i18n/language";
import { downloadBlob } from "./download";

interface AccountingExportProps {
  readonly rows: readonly ReportRow[];
  readonly currency: string;
  readonly titles: ReadonlyMap<string, string>;
}

const FIELD = "mt-1 block w-full rounded-md border border-neutral-400 bg-transparent px-2 py-1";
const NAMES: Record<AccountingFormat, string> = { quickbooks: "QuickBooks", xero: "Xero" };

function isFormat(value: string): value is AccountingFormat {
  return value in NAMES;
}

function isOrder(value: string): value is DateOrder {
  return value === "day-first" || value === "month-first";
}

export function AccountingExport({ rows, currency, titles }: AccountingExportProps) {
  const t = useT();
  const [format, setFormat] = useState<AccountingFormat>("quickbooks");
  const [order, setOrder] = useState<DateOrder>("day-first");
  const [status, setStatus] = useState("");

  function download() {
    const file = accountingCsv(rows, currency, format, order);
    const name = `expenses-${format}-${localIsoDate(new Date())}.csv`;
    downloadBlob(new Blob([file.csv], { type: "text/csv;charset=utf-8" }), name);
    const undated = file.undated.map((id) => titles.get(id) ?? id).join(", ");
    setStatus(
      t("accounting.saved", { app: NAMES[format], lines: file.lines, currency }) +
        (undated === "" ? "" : t("accounting.undated", { names: undated })),
    );
  }

  return (
    <details className="rounded-lg border border-neutral-300 p-2 text-xs dark:border-neutral-700">
      <summary className="cursor-pointer font-semibold">{t("accounting.summary")}</summary>
      <div className="mt-2 space-y-2">
        <p>{t("accounting.help")}</p>
        <label className="block">
          {t("accounting.format")}
          <select
            value={format}
            onChange={(event) => isFormat(event.target.value) && setFormat(event.target.value)}
            className={FIELD}
          >
            <option value="quickbooks">{t("accounting.quickbooks")}</option>
            <option value="xero">{t("accounting.xero")}</option>
          </select>
        </label>
        <label className="block">
          {t("accounting.dateOrder")}
          <select
            value={order}
            onChange={(event) => isOrder(event.target.value) && setOrder(event.target.value)}
            className={FIELD}
          >
            <option value="day-first">{t("accounting.dayFirst")}</option>
            <option value="month-first">{t("accounting.monthFirst")}</option>
          </select>
        </label>
        <button
          type="button"
          onClick={download}
          className="rounded-md border border-neutral-500 px-3 py-1 font-semibold"
        >
          {t("accounting.download", { app: NAMES[format] })}
        </button>
        {status === "" ? null : <p role="status">{status}</p>}
      </div>
    </details>
  );
}

"use client";
/**
 * "Check against your card statement": load the bank's CSV export, see which charges have a
 * receipt, add the missing ones as expenses without a receipt, and see which receipts were not
 * paid on this card. The statement stays in this tab: it is not saved or sent anywhere.
 */
import { useState } from "react";
import { useT, type Translate } from "@/features/i18n/language";
import { addDeclaredExpense } from "@/features/review/actions";
import { isCurrencyCode, toMoneyString } from "@/lib/money/money";
import type { ReportRow } from "@/lib/report/totals";
import { reconcile } from "@/lib/statement/match";
import { parseStatement, type Statement, type StatementLine } from "@/lib/statement/parse";

interface StatementPanelProps {
  readonly rows: readonly ReportRow[];
  readonly reportCurrency: string;
  readonly titles: ReadonlyMap<string, string>;
}

/** An INR card statement for the sample trip: bank margin on foreign charges, one charge with no receipt. */
const SAMPLE_STATEMENT = "/samples/card-statement-inr.csv";
const BUTTON = "rounded-md border border-current px-3 py-1 font-medium disabled:opacity-50";
const FIELD = "mt-1 block w-full rounded-md border border-neutral-400 bg-transparent px-2 py-1";

export function StatementPanel({ rows, reportCurrency, titles }: StatementPanelProps) {
  const t = useT();
  const [statement, setStatement] = useState<{ name: string; value: Statement } | null>(null);
  const [currency, setCurrency] = useState(reportCurrency);
  const [message, setMessage] = useState("");

  function read(name: string, text: string) {
    const result = parseStatement(text);
    setStatement(result.ok ? { name, value: result.value } : null);
    setMessage(result.ok ? "" : result.error);
  }

  async function load(file: File | undefined) {
    if (file !== undefined) {
      read(file.name, await file.text());
    }
  }

  async function loadSample() {
    const response = await fetch(SAMPLE_STATEMENT);
    setCurrency("INR");
    read(t("statement.sampleName"), await response.text());
  }

  async function addMissing(line: StatementLine) {
    const added = await addDeclaredExpense({
      merchant: line.description === "" ? "Card charge" : line.description.slice(0, 80),
      date: line.date,
      total: line.amount,
      currency,
      category: "other",
    });
    setMessage(
      added.ok
        ? t("statement.added", {
            amount: toMoneyString(line.amount, currency),
            currency,
            date: line.date,
          })
        : added.error,
    );
  }

  const validCurrency = isCurrencyCode(currency);
  return (
    <details data-tour="statement" className="surface-card p-4 text-sm">
      <summary className="cursor-pointer font-semibold">{t("statement.summary")}</summary>
      <div className="mt-3 space-y-3">
        <p>{t("statement.help")}</p>
        <label className="block">
          {t("statement.currency")}
          <input
            value={currency}
            onChange={(event) => setCurrency(event.target.value.trim().toUpperCase())}
            maxLength={3}
            className={FIELD}
          />
        </label>
        <label className="block">
          {t("statement.file")}
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(event) => void load(event.target.files?.[0])}
            className="mt-1 block w-full"
          />
        </label>
        <button type="button" onClick={() => void loadSample()} className={BUTTON}>
          {t("statement.trySample")}
        </button>
        {message === "" ? null : <p role="status">{message}</p>}
        {statement !== null && validCurrency ? (
          <StatementResults
            name={statement.name}
            statement={statement.value}
            result={reconcile(statement.value.charges, rows, currency, reportCurrency)}
            currency={currency}
            titles={titles}
            onAdd={(line) => void addMissing(line)}
            onForget={() => setStatement(null)}
          />
        ) : null}
        {validCurrency ? null : <p role="alert">Type a three-letter currency code.</p>}
      </div>
    </details>
  );
}

function notMatchedText(t: Translate, credits: number, skipped: number): string | null {
  const parts = [
    credits === 0 ? null : t("statement.refunds", { count: credits }),
    skipped === 0 ? null : t("statement.unreadable", { count: skipped }),
  ].filter((part) => part !== null);
  return parts.length === 0 ? null : parts.join(", ");
}

interface StatementResultsProps {
  readonly name: string;
  readonly statement: Statement;
  readonly result: ReturnType<typeof reconcile>;
  readonly currency: string;
  readonly titles: ReadonlyMap<string, string>;
  readonly onAdd: (line: StatementLine) => void;
  readonly onForget: () => void;
}

function StatementResults(props: StatementResultsProps) {
  const { name, statement, result, currency, titles, onAdd, onForget } = props;
  const t = useT();
  const title = (id: string) => titles.get(id) ?? id;
  const money = (amount: string) => `${toMoneyString(amount, currency)} ${currency}`;
  const charges = statement.charges.length;
  const notMatched = notMatchedText(t, statement.credits.length, statement.skipped.length);
  return (
    <div className="space-y-3">
      <p className="font-medium">
        {t("statement.matched", { name, matched: result.matches.length, count: charges })}
      </p>
      {notMatched === null ? null : <p>{t("statement.notMatched", { list: notMatched })}</p>}
      {result.chargesWithoutReceipt.length > 0 ? (
        <ul aria-label={t("statement.noReceipt")} className="space-y-2">
          {result.chargesWithoutReceipt.map((line) => (
            <li key={line.line} className="rounded-lg border border-amber-600 p-2">
              <p>
                {line.date} · {line.description || t("statement.noDescription")} ·{" "}
                {money(line.amount)}
              </p>
              <button type="button" onClick={() => onAdd(line)} className={`${BUTTON} mt-1`}>
                {t("statement.addWithout")}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {result.receiptsNotOnStatement.length > 0 ? (
        <ul aria-label={t("statement.notOnStatement")} className="list-disc space-y-1 pl-5">
          {result.receiptsNotOnStatement.map((item) => (
            <li key={item.id}>
              {title(item.id)}: {item.reason}
            </li>
          ))}
        </ul>
      ) : null}
      {result.matches.length > 0 ? (
        <ul aria-label={t("statement.matchedList")} className="list-disc space-y-1 pl-5">
          {result.matches.map((match) => (
            <li key={match.line.line}>
              {match.line.date} · {money(match.line.amount)} ↔ {title(match.receiptId)}
              {match.exact ? "" : t("statement.converted", { amount: match.receiptAmount })}
            </li>
          ))}
        </ul>
      ) : null}
      <button type="button" onClick={onForget} className={BUTTON}>
        {t("statement.forget")}
      </button>
    </div>
  );
}

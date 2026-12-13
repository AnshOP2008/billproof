"use client";
/**
 * Company policy in plain words → rules the code checks on every receipt. The rules are shown
 * so a person can see exactly what will be enforced, and remove any they disagree with.
 */
import { useId, useState, type FormEvent } from "react";
import { useT } from "@/features/i18n/language";
import { describeRule, MAX_POLICY_TEXT } from "@/lib/policy/draft";
import type { PolicyRule } from "@/lib/policy/rules";
import { requestRules, savePolicy, type StoredPolicy } from "./policy-store";

interface PolicyPanelProps {
  readonly policy: StoredPolicy;
  readonly currency: string;
  readonly violationCount: number;
}

export function PolicyPanel({ policy, currency, violationCount }: PolicyPanelProps) {
  const t = useT();
  const id = useId();
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = new FormData(event.currentTarget).get("policy");
    if (typeof text !== "string" || text.trim() === "") {
      return;
    }
    setBusy(true);
    setStatus(t("policy.reading"));
    const reply = await requestRules(text, currency);
    setBusy(false);
    if (!reply.ok) {
      setStatus(reply.error);
      return;
    }
    await savePolicy(text, reply.rules);
    const skipped =
      reply.rejected.length > 0 ? t("policy.rejected", { list: reply.rejected.join(", ") }) : "";
    setStatus(t("policy.saved", { count: reply.rules.length }) + skipped);
  }

  async function remove(rule: PolicyRule) {
    await savePolicy(
      policy.text,
      policy.rules.filter((kept) => kept.id !== rule.id),
    );
  }

  return (
    <section data-tour="policy" aria-labelledby={`${id}-heading`} className="surface-card p-4">
      <h2 id={`${id}-heading`} className="text-lg font-semibold">
        {t("policy.heading")}
      </h2>
      <form onSubmit={(event) => void submit(event)} className="mt-2 space-y-2">
        <label htmlFor={id} className="text-sm">
          {t("policy.label", { currency })}
        </label>
        <textarea
          id={id}
          key={policy.text}
          name="policy"
          rows={3}
          maxLength={MAX_POLICY_TEXT}
          defaultValue={policy.text}
          placeholder={t("policy.example")}
          className="w-full rounded-md border border-neutral-500 bg-white px-2 py-1.5 text-sm text-neutral-950 dark:bg-neutral-900 dark:text-neutral-50"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-blue-700 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {t("policy.submit")}
        </button>
      </form>
      <p role="status" className="mt-2 text-xs">
        {status}
      </p>
      {policy.rules.length > 0 ? (
        <>
          <ul className="mt-2 space-y-1 text-sm" aria-label={t("policy.rules")}>
            {policy.rules.map((rule) => (
              <li key={rule.id} className="flex items-start justify-between gap-2">
                <span>
                  <span className="font-medium">{rule.label}</span>
                  <span lang="en" className="block text-xs">
                    {describeRule(rule, currency)}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => void remove(rule)}
                  className="shrink-0 text-xs underline underline-offset-2"
                >
                  {t("policy.remove")}
                  <span className="sr-only">{t("policy.removeRule", { label: rule.label })}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm font-medium">
            {violationCount === 0 ? t("policy.none") : t("policy.flags", { count: violationCount })}
          </p>
        </>
      ) : null}
    </section>
  );
}

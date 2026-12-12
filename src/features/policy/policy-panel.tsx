"use client";
/**
 * Company policy in plain words → rules the code checks on every receipt. The rules are shown
 * so a person can see exactly what will be enforced, and remove any they disagree with.
 */
import { useId, useState, type FormEvent } from "react";
import { describeRule, MAX_POLICY_TEXT } from "@/lib/policy/draft";
import type { PolicyRule } from "@/lib/policy/rules";
import { requestRules, savePolicy, type StoredPolicy } from "./policy-store";

interface PolicyPanelProps {
  readonly policy: StoredPolicy;
  readonly currency: string;
  readonly violationCount: number;
}

const EXAMPLE = "Meals up to 1500 per person. No alcohol. Entertainment is not reimbursed.";

export function PolicyPanel({ policy, currency, violationCount }: PolicyPanelProps) {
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
    setStatus("Reading the policy…");
    const reply = await requestRules(text, currency);
    setBusy(false);
    if (!reply.ok) {
      setStatus(reply.error);
      return;
    }
    await savePolicy(text, reply.rules);
    const skipped =
      reply.rejected.length > 0 ? ` Could not use: ${reply.rejected.join(", ")}.` : "";
    setStatus(`${reply.rules.length} rule(s) saved.${skipped}`);
  }

  async function remove(rule: PolicyRule) {
    await savePolicy(
      policy.text,
      policy.rules.filter((kept) => kept.id !== rule.id),
    );
  }

  return (
    <section
      data-tour="policy"
      aria-labelledby={`${id}-heading`}
      className="rounded-xl border border-neutral-300 p-4 dark:border-neutral-700"
    >
      <h2 id={`${id}-heading`} className="text-lg font-semibold">
        Spending policy
      </h2>
      <form onSubmit={(event) => void submit(event)} className="mt-2 space-y-2">
        <label htmlFor={id} className="text-sm">
          Write the rules in plain words ({currency})
        </label>
        <textarea
          id={id}
          key={policy.text}
          name="policy"
          rows={3}
          maxLength={MAX_POLICY_TEXT}
          defaultValue={policy.text}
          placeholder={EXAMPLE}
          className="w-full rounded-md border border-neutral-500 bg-white px-2 py-1.5 text-sm text-neutral-950 dark:bg-neutral-900 dark:text-neutral-50"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-blue-700 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          Turn into rules
        </button>
      </form>
      <p role="status" className="mt-2 text-xs">
        {status}
      </p>
      {policy.rules.length > 0 ? (
        <>
          <ul className="mt-2 space-y-1 text-sm" aria-label="Rules being checked">
            {policy.rules.map((rule) => (
              <li key={rule.id} className="flex items-start justify-between gap-2">
                <span>
                  <span className="font-medium">{rule.label}</span>
                  <span className="block text-xs">{describeRule(rule, currency)}</span>
                </span>
                <button
                  type="button"
                  onClick={() => void remove(rule)}
                  className="shrink-0 text-xs underline underline-offset-2"
                >
                  Remove<span className="sr-only"> rule: {rule.label}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm font-medium">
            {violationCount === 0
              ? "No receipt breaks these rules."
              : `${violationCount} policy flag(s) on receipts below.`}
          </p>
        </>
      ) : null}
    </section>
  );
}

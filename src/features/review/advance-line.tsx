/**
 * The cash advance set against the report total: who pays whom, so the person does not have to
 * work it out. The amounts come from advanceSettlement (exact decimals).
 */
import { useT } from "@/features/i18n/language";
import type { AdvanceSettlement } from "@/lib/report/details";

const OUTCOME = {
  "company-owes": "totals.companyOwes",
  return: "totals.youReturn",
  settled: "totals.settled",
} as const;

export function AdvanceLine({
  settlement,
  currency,
}: {
  readonly settlement: AdvanceSettlement;
  readonly currency: string;
}) {
  const t = useT();
  return (
    <div className="mt-2 rounded-md border border-current/30 p-2 text-sm">
      <p className="text-muted">{t("totals.advance", { advance: settlement.advance, currency })}</p>
      <p className="font-semibold">
        {t(OUTCOME[settlement.direction], { balance: settlement.balance, currency })}
      </p>
    </div>
  );
}

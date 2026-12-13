/**
 * GST input credit for Indian bills: the GST on counted INR receipts, added up per seller GSTIN
 * whose check digit is right, and the GST that cannot be claimed (no GSTIN on the photo, or one
 * that fails its check digit), each with the reason. Exact decimals; nothing is estimated.
 */
import { sumAmounts, toMoneyString, type AmountInput } from "../money/money";
import type { ReportRow } from "./totals";

export interface GstClaim {
  readonly gstin: string;
  readonly gst: string;
  readonly receipts: number;
}

export interface GstBlocked {
  readonly id: string;
  readonly gst: string;
  readonly reason: string;
}

export interface GstCredit {
  readonly claims: readonly GstClaim[];
  readonly blocked: readonly GstBlocked[];
  readonly claimable: string;
  readonly notClaimable: string;
}

const NO_GSTIN = "No GSTIN found on the photo";
const BAD_GSTIN = "GSTIN fails its check digit";

/** Null when no counted INR receipt shows GST. */
export function gstCredit(rows: readonly ReportRow[]): GstCredit | null {
  const withGst = rows.filter(
    (row) => row.counted && row.originalCurrency === "INR" && row.originalTax !== null,
  );
  if (withGst.length === 0) {
    return null;
  }
  const byGstin = new Map<string, string[]>();
  const blocked: GstBlocked[] = [];
  for (const row of withGst) {
    const gst = row.originalTax ?? "0";
    const gstins = (row.taxIds ?? []).filter((id) => id.kind === "GSTIN");
    const valid = gstins.find((id) => id.valid);
    if (valid === undefined) {
      blocked.push({
        id: row.id,
        gst: money(gst),
        reason: gstins.length > 0 ? BAD_GSTIN : NO_GSTIN,
      });
      continue;
    }
    byGstin.set(valid.value, [...(byGstin.get(valid.value) ?? []), gst]);
  }
  const claims = [...byGstin.entries()]
    .sort(([first], [second]) => first.localeCompare(second))
    .map(([gstin, amounts]) => ({
      gstin,
      gst: money(sumAmounts(amounts)),
      receipts: amounts.length,
    }));
  return {
    claims,
    blocked,
    claimable: money(sumAmounts(claims.map((claim) => claim.gst))),
    notClaimable: money(sumAmounts(blocked.map((entry) => entry.gst))),
  };
}

function money(amount: AmountInput): string {
  return toMoneyString(amount, "INR");
}

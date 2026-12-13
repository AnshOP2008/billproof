/**
 * The sign-off block that closes the PDF, as paper expense reports do: the claimant's
 * declaration, then a line to sign and date for the person submitting and for the approver.
 * The claimant's name comes from Report details when it is filled in; otherwise it is a blank
 * line to write on, so the printed report still works.
 */
import type { ReportDetails } from "./details";

export const DECLARATION =
  "I confirm these expenses were paid for work, are shown at their real amounts and are not claimed anywhere else.";

const BLANK = "______________________________";
const SIGN_AND_DATE = `Signature: ${BLANK}    Date: ______________`;

export interface SignOff {
  readonly declaration: string;
  /** Each party in order: a "who" line, then where to sign and date. */
  readonly parties: readonly { readonly who: string; readonly sign: string }[];
}

export function signOff(details: ReportDetails): SignOff {
  const name = details.preparedBy === "" ? BLANK : details.preparedBy;
  const approver = details.reportFor === "" ? "" : ` (${details.reportFor})`;
  return {
    declaration: DECLARATION,
    parties: [
      { who: `Submitted by: ${name}`, sign: SIGN_AND_DATE },
      { who: `Approved by${approver}: ${BLANK}`, sign: SIGN_AND_DATE },
    ],
  };
}

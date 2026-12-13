/**
 * POST /api/email/inbound/cloudmailin with its outside world passed in. A wrong secret is 401;
 * a missing or expired code, or an email with no receipt attached, is 422 with a reason, which
 * CloudMailin returns to the sender as a bounce, so they learn why nothing arrived.
 */
import { parseInboundEmail, secretFromAuthorization, type EmailFile } from "./inbound";

export interface InboundDependencies {
  readonly secret: string | undefined;
  /** Same-length comparison that takes the same time whatever matches. */
  readonly sameSecret: (given: string, expected: string) => boolean;
  /** Marks a pending or paired code as receiving email; false when unknown or expired. */
  readonly claimForEmail: (code: string) => Promise<boolean>;
  readonly queueEmailFile: (code: string, file: EmailFile) => Promise<void>;
}

export interface InboundOutcome {
  readonly status: number;
  readonly message: string;
}

export async function handleInboundEmail(
  body: unknown,
  authorization: string | null,
  dependencies: InboundDependencies,
): Promise<InboundOutcome> {
  const given = secretFromAuthorization(authorization);
  if (
    dependencies.secret === undefined ||
    given === null ||
    !dependencies.sameSecret(given, dependencies.secret)
  ) {
    return { status: 401, message: "Not authorised" };
  }
  const email = parseInboundEmail(body);
  if (email === null) {
    return { status: 400, message: "Not an email in the expected format" };
  }
  if (email.code === null || !(await dependencies.claimForEmail(email.code))) {
    return {
      status: 422,
      message:
        "BillProof: no live pairing code found. Open BillProof, press Connect under 'Send from your phone' and email to the address it shows.",
    };
  }
  if (email.files.length === 0) {
    return {
      status: 422,
      message: "BillProof: no receipt attached. Attach a JPG, PNG, WebP photo or a PDF.",
    };
  }
  for (const file of email.files) {
    await dependencies.queueEmailFile(email.code, file);
  }
  return { status: 200, message: `Queued ${email.files.length} receipt file(s)` };
}

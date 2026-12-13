# 6. Receipts by email through an inbound address, not mailbox access

**Status:** accepted

## Context

The brief's bonus asks for receipts sent "by email or a chat bot". Reading a person's Gmail needs
Google's restricted mail scope: until an app passes Google's security review (weeks, with a paid
assessment), every user sees an "unverified app" warning and only listed test users can sign in.
One inbound-mail service refused sign-ups from public email domains. A forwarding address on our
own domain would need a domain with mail records, which the free Vercel address cannot have.

## Decision

Use an inbound-mail service (CloudMailin, free plan) that turns each email sent to
`box+CODE@cloudmailin.net` into a JSON POST to `/api/email/inbound/cloudmailin`. The pairing code
from the Telegram panel goes after the "+", so one code pairs both. The route accepts only a
secret sent in the Authorization header (compared in constant time), keeps photos and PDFs only,
and queues them in the same inbox the browser already collects Telegram files from.

## Consequences

- No Google sign-in, no warning screen and no access to anyone's mailbox: people forward only the
  receipts they choose.
- Every emailed receipt goes through the same checks as an upload, with no second code path.
- The free plan caps an email at 512 KB; bigger phone photos should go by Telegram or upload.
- An unknown code or an email with nothing attached is answered 422 with a reason, which the
  service bounces to the sender, so a mistake is never silent.
- The attachment bytes wait in Redis until the browser collects them once (then deleted), for at
  most 7 days.

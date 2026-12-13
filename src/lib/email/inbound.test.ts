import fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import {
  downloadAny,
  MAX_EMAIL_FILES,
  pairCodeFrom,
  pairedAddress,
  parseInboundEmail,
  secretFromAuthorization,
} from "./inbound";

const PHOTO = { file_name: "cab.jpg", content_type: "image/jpeg", content: btoa("jpeg-bytes") };

describe("an emailed receipt", () => {
  it("takes the pairing code from the + tag, else from the subject", () => {
    expect(pairCodeFrom("box+k7m2pq@cloudmailin.net", "Fwd: receipt")).toBe("K7M2PQ");
    expect(pairCodeFrom("box@cloudmailin.net", "Fwd: receipts K7M2PQ")).toBe("K7M2PQ");
    expect(pairCodeFrom("box+hello@cloudmailin.net", "no code here")).toBeNull();
    // 0, O, 1, I and L are never in a code, so words like "HOTEL1" cannot be mistaken for one.
    expect(pairCodeFrom("box@cloudmailin.net", "HOTEL1 bill")).toBeNull();
  });

  it("keeps only photos and PDFs with content, at most ten", () => {
    const email = parseInboundEmail({
      envelope: { to: "box+K7M2PQ@cloudmailin.net" },
      headers: { subject: "Fwd" },
      attachments: [
        PHOTO,
        { file_name: "invite.ics", content_type: "text/calendar", content: "x" },
        { file_name: "empty.pdf", content_type: "application/pdf", content: "" },
        { file_name: null, content_type: "APPLICATION/PDF", content: btoa("pdf") },
        ...Array.from({ length: 12 }, () => PHOTO),
      ],
    });
    expect(email?.code).toBe("K7M2PQ");
    expect(email?.files).toHaveLength(MAX_EMAIL_FILES);
    expect(email?.files[1]).toEqual({
      name: "email-receipt-3",
      mimeType: "application/pdf",
      base64: btoa("pdf"),
    });
    expect(parseInboundEmail({ attachments: [] })).toBeNull();
  });

  it("reads the secret from a Bearer or Basic Authorization header only", () => {
    expect(secretFromAuthorization("Bearer s3cret")).toBe("s3cret");
    expect(secretFromAuthorization(`Basic ${btoa("user:s3cret")}`)).toBe("s3cret");
    expect(secretFromAuthorization("Token s3cret")).toBeNull();
    expect(secretFromAuthorization("Bearer")).toBeNull();
    expect(secretFromAuthorization(null)).toBeNull();
  });

  it("builds the address for one pairing, and none when email is not set up", () => {
    expect(pairedAddress("box@cloudmailin.net", "K7M2PQ")).toBe("box+K7M2PQ@cloudmailin.net");
    expect(pairedAddress(undefined, "K7M2PQ")).toBeNull();
  });

  it("hands out emailed bytes exactly as sent, and other ids from Telegram", async () => {
    const telegram = vi.fn(() => Promise.resolve(new Uint8Array([9])));
    await fc.assert(
      fc.asyncProperty(fc.uint8Array({ maxLength: 64 }), async (bytes) => {
        const base64 = btoa(String.fromCharCode(...bytes));
        const download = downloadAny(
          (id) => Promise.resolve(id === "u1" ? base64 : null),
          telegram,
        );
        expect(await download("mail:u1")).toEqual(bytes);
      }),
    );
    const download = downloadAny(() => Promise.resolve(null), telegram);
    expect(await download("AgAC-telegram")).toEqual(new Uint8Array([9]));
    await expect(download("mail:gone")).rejects.toThrow("expired");
  });
});

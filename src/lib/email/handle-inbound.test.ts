import { describe, expect, it, vi } from "vitest";
import { memoryPairingStore } from "../telegram/store";
import { handleInboundEmail, type InboundDependencies } from "./handle-inbound";

const body = (
  to: string,
  attachments: unknown[] = [
    { file_name: "cab.jpg", content_type: "image/jpeg", content: btoa("jpeg") },
  ],
) => ({ envelope: { to }, headers: { subject: "Fwd: receipt" }, attachments });

function setup(overrides: Partial<InboundDependencies> = {}) {
  const store = memoryPairingStore();
  const deps: InboundDependencies = {
    secret: "s3cret",
    sameSecret: (given, expected) => given === expected,
    claimForEmail: store.claimForEmail,
    queueEmailFile: store.queueEmailFile,
    ...overrides,
  };
  return { store, deps };
}

describe("POST /api/email/inbound/cloudmailin", () => {
  it("queues the attachment for the browser that made the code, which then collects it", async () => {
    const { store, deps } = setup();
    await store.createCode("K7M2PQ");
    const outcome = await handleInboundEmail(body("box+K7M2PQ@x.net"), "Bearer s3cret", deps);
    expect(outcome).toEqual({ status: 200, message: "Queued 1 receipt file(s)" });
    expect(await store.status("K7M2PQ")).toBe("paired");
    expect(await store.chatForCode("K7M2PQ")).toBeNull();
    const { file } = await store.takeFile("K7M2PQ");
    expect(file).toMatchObject({ name: "cab.jpg", mimeType: "image/jpeg" });
    const id = file?.fileId.replace("mail:", "") ?? "";
    expect(await store.takeEmailBytes(id)).toBe(btoa("jpeg"));
    expect(await store.takeEmailBytes(id)).toBeNull();
  });

  it("refuses a wrong or missing secret before reading the email", async () => {
    const claim = vi.fn(() => Promise.resolve(true));
    const { deps } = setup({ claimForEmail: claim });
    expect((await handleInboundEmail(body("box+K7M2PQ@x.net"), "Bearer nope", deps)).status).toBe(
      401,
    );
    expect((await handleInboundEmail(body("box+K7M2PQ@x.net"), null, deps)).status).toBe(401);
    const unset = setup({ secret: undefined }).deps;
    expect(
      (await handleInboundEmail(body("box+K7M2PQ@x.net"), "Bearer s3cret", unset)).status,
    ).toBe(401);
    expect(claim).not.toHaveBeenCalled();
  });

  it("bounces with a reason when the code is unknown or nothing is attached", async () => {
    const { store, deps } = setup();
    const unknown = await handleInboundEmail(body("box+K7M2PQ@x.net"), "Bearer s3cret", deps);
    expect(unknown.status).toBe(422);
    expect(unknown.message).toContain("no live pairing code");
    await store.createCode("K7M2PQ");
    const bare = await handleInboundEmail(body("box+K7M2PQ@x.net", []), "Bearer s3cret", deps);
    expect(bare).toMatchObject({ status: 422 });
    expect(bare.message).toContain("no receipt attached");
    expect((await handleInboundEmail({ nope: 1 }, "Bearer s3cret", deps)).status).toBe(400);
  });

  it("lets a code used by email still pair with Telegram", async () => {
    const { store, deps } = setup();
    await store.createCode("K7M2PQ");
    await handleInboundEmail(body("box+K7M2PQ@x.net"), "Bearer s3cret", deps);
    expect(await store.claimCode("K7M2PQ", 42)).toBe(true);
    expect(await store.chatForCode("K7M2PQ")).toBe(42);
  });
});

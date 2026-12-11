import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { BOT_REPLIES, handleUpdate } from "./handle-update";
import { handleInbox } from "./handle-inbox";
import { codeFromCommand, newPairCode, PAIR_CODE_PATTERN } from "./pairing";
import { memoryPairingStore, PAIRED_TTL_SECONDS } from "./store";
import { pickFile } from "./update";

const chat = { id: 42 };

function bot() {
  let clock = 0;
  const store = memoryPairingStore(() => clock);
  const replies: string[] = [];
  const send = (message: Record<string, unknown>, updateId = 1) =>
    handleUpdate(
      { update_id: updateId, message: { chat, ...message } },
      { store, reply: async (_chat, text) => void replies.push(text) },
    );
  return { store, replies, send, advance: (ms: number) => (clock += ms) };
}

describe("pairing codes", () => {
  it("always match the pattern, for any random bytes", () => {
    fc.assert(
      fc.property(fc.uint8Array({ minLength: 12, maxLength: 12 }), (bytes) => {
        let call = 0;
        const code = newPairCode(() => (call++ === 0 ? bytes : new Uint8Array(12).fill(7)));
        expect(code).toMatch(PAIR_CODE_PATTERN);
      }),
    );
  });

  it("reads /start and /pair commands, rejecting look-alike characters", () => {
    expect(codeFromCommand("/start abc234")).toBe("ABC234");
    expect(codeFromCommand("/pair@ReceiptBot ABC234")).toBe("ABC234");
    expect(codeFromCommand("/start ABC0O1")).toBeNull();
    expect(codeFromCommand("/start")).toBeNull();
    expect(codeFromCommand("hello ABC234")).toBeNull();
  });
});

describe("choosing the file from a message", () => {
  it("takes the widest photo within the cap", () => {
    const pick = pickFile(
      {
        chat,
        photo: [
          { file_id: "small", width: 320, file_size: 20_000 },
          { file_id: "huge", width: 4000, file_size: 9_000_000 },
          { file_id: "big", width: 1280, file_size: 200_000 },
        ],
      },
      7,
    );
    expect(pick).toEqual({
      kind: "file",
      file: { fileId: "big", name: "telegram-7.jpg", mimeType: "image/jpeg" },
    });
  });

  it("accepts image and PDF documents, refusing others and oversized ones", () => {
    const pdf = {
      file_id: "d",
      file_name: "taxi.pdf",
      mime_type: "application/pdf",
      file_size: 1000,
    };
    expect(pickFile({ chat, document: pdf }, 1)).toMatchObject({
      kind: "file",
      file: { name: "taxi.pdf" },
    });
    expect(pickFile({ chat, document: { file_id: "d" } }, 1)).toEqual({ kind: "unsupported" });
    expect(pickFile({ chat, document: { ...pdf, file_size: 5e6 } }, 1)).toEqual({
      kind: "too_large",
    });
    expect(pickFile({ chat, document: { file_id: "d", mime_type: "image/png" } }, 3)).toMatchObject(
      {
        file: { name: "telegram-3" },
      },
    );
    expect(pickFile({ chat, photo: [{ file_id: "x", width: 9000, file_size: 9e6 }] }, 1)).toEqual({
      kind: "too_large",
    });
    expect(pickFile({ chat, text: "hi" }, 1)).toEqual({ kind: "none" });
  });
});

describe("the bot conversation", () => {
  it("pairs with a code the browser created, then queues receipts for that browser", async () => {
    const { store, replies, send } = bot();
    await store.createCode("ABC234");
    await send({ photo: [{ file_id: "early", width: 800 }] });
    await send({ text: "/start ZZZ999" });
    await send({ text: "/start ABC234" });
    await send({ photo: [{ file_id: "p1", width: 800 }] }, 2);
    await send({ text: "what now?" });
    await send({ document: { file_id: "x", mime_type: "text/plain" } });
    await send({ document: { file_id: "x", mime_type: "application/pdf", file_size: 9e6 } });
    expect(replies).toEqual([
      BOT_REPLIES.notPaired,
      BOT_REPLIES.badCode,
      BOT_REPLIES.paired,
      BOT_REPLIES.queued,
      BOT_REPLIES.help,
      BOT_REPLIES.unsupported,
      BOT_REPLIES.tooLarge,
    ]);
    expect(await store.takeFile("ABC234")).toEqual({
      file: { fileId: "p1", name: "telegram-2.jpg", mimeType: "image/jpeg" },
      waiting: 0,
    });
  });

  it("ignores malformed updates and lets nobody else claim a paired code", async () => {
    const { store, replies } = bot();
    await handleUpdate({ nonsense: true }, { store, reply: async () => undefined });
    await handleUpdate({ update_id: 1 }, { store, reply: async () => undefined });
    await store.createCode("ABC234");
    expect(await store.claimCode("ABC234", 1)).toBe(true);
    expect(await store.claimCode("ABC234", 1)).toBe(true);
    expect(await store.claimCode("ABC234", 2)).toBe(false);
    expect(await store.claimCode("NOPE22", 2)).toBe(false);
    expect(replies).toEqual([]);
  });

  it("expires pairings", async () => {
    const { store, advance } = bot();
    await store.createCode("ABC234");
    await store.claimCode("ABC234", 42);
    advance(PAIRED_TTL_SECONDS * 1000 + 1);
    expect(await store.status("ABC234")).toBe("unknown");
    expect(await store.codeForChat(42)).toBeNull();
    await store.pushFile("ABC234", { fileId: "f", name: "n", mimeType: "image/jpeg" });
    expect(await store.takeFile("ABC234")).toEqual({ file: null, waiting: 0 });
  });
});

describe("the browser's inbox", () => {
  it("reports pending, then hands over files one at a time as base64", async () => {
    const { store, send } = bot();
    const deps = {
      status: store.status,
      takeFile: store.takeFile,
      download: async () => new Uint8Array([104, 105]),
    };
    expect((await handleInbox({ code: "bad" }, deps)).status).toBe(400);
    expect((await handleInbox({ code: "ABC234" }, deps)).status).toBe(404);
    await store.createCode("ABC234");
    expect((await handleInbox({ code: "ABC234" }, deps)).body).toEqual({
      ok: true,
      paired: false,
      file: null,
      waiting: 0,
    });
    await send({ text: "/start ABC234" });
    await send({ photo: [{ file_id: "p1", width: 800 }] }, 5);
    await send({ photo: [{ file_id: "p2", width: 800 }] }, 6);
    expect((await handleInbox({ code: "ABC234" }, deps)).body).toEqual({
      ok: true,
      paired: true,
      file: { name: "telegram-5.jpg", mimeType: "image/jpeg", base64: "aGk=" },
      waiting: 1,
    });
    await handleInbox({ code: "ABC234" }, deps);
    expect((await handleInbox({ code: "ABC234" }, deps)).body).toMatchObject({
      paired: true,
      file: null,
    });
  });
});

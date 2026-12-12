/**
 * Pairing and inbox state. The browser creates a code (pending, 15 minutes); a chat claims it
 * (paired, 7 days); files wait in a short queue. The Redis store follows the same contract.
 */
import type { TelegramStore } from "./handle-update";
import type { InboxDependencies } from "./handle-inbox";
import type { IncomingFile } from "./update";

export const PENDING_TTL_SECONDS = 15 * 60;
export const PAIRED_TTL_SECONDS = 7 * 24 * 60 * 60;
export const MAX_QUEUED_FILES = 50;

export interface PairingStore extends TelegramStore {
  readonly createCode: (code: string) => Promise<void>;
  readonly status: InboxDependencies["status"];
  readonly takeFile: InboxDependencies["takeFile"];
  /** The chat a paired code belongs to, or null while pending, expired or unknown. */
  readonly chatForCode: (code: string) => Promise<number | null>;
}

interface Entry {
  chatId: number | null;
  expiresAt: number;
  files: IncomingFile[];
}

export function memoryPairingStore(now: () => number = Date.now): PairingStore {
  const codes = new Map<string, Entry>();
  const chats = new Map<number, string>();
  const live = (code: string) => {
    const entry = codes.get(code);
    if (entry !== undefined && entry.expiresAt <= now()) {
      codes.delete(code);
      return undefined;
    }
    return entry;
  };
  return {
    createCode: async (code) => {
      codes.set(code, { chatId: null, expiresAt: now() + PENDING_TTL_SECONDS * 1000, files: [] });
    },
    claimCode: async (code, chatId) => {
      const entry = live(code);
      if (entry === undefined) {
        return false;
      }
      if (entry.chatId !== null) {
        return entry.chatId === chatId;
      }
      entry.chatId = chatId;
      entry.expiresAt = now() + PAIRED_TTL_SECONDS * 1000;
      chats.set(chatId, code);
      return true;
    },
    codeForChat: async (chatId) => {
      const code = chats.get(chatId);
      return code !== undefined && live(code) !== undefined ? code : null;
    },
    pushFile: async (code, file) => {
      const entry = live(code);
      if (entry !== undefined && entry.files.length < MAX_QUEUED_FILES) {
        entry.files.push(file);
      }
    },
    status: async (code) => {
      const entry = live(code);
      if (entry === undefined) {
        return "unknown";
      }
      return entry.chatId === null ? "pending" : "paired";
    },
    takeFile: async (code) => {
      const files = live(code)?.files ?? [];
      const file = files.shift() ?? null;
      return { file, waiting: files.length };
    },
    chatForCode: async (code) => live(code)?.chatId ?? null,
  };
}

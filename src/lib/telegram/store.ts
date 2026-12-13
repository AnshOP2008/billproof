/**
 * Pairing and inbox state. The browser creates a code (pending, 15 minutes); a chat claims it
 * (paired, 7 days); files wait in a short queue. The Redis store follows the same contract.
 */
import type { TelegramStore } from "./handle-update";
import type { InboxDependencies } from "./handle-inbox";
import type { EmailFile } from "../email/inbound";
import type { IncomingFile } from "./update";

export const PENDING_TTL_SECONDS = 15 * 60;
export const PAIRED_TTL_SECONDS = 7 * 24 * 60 * 60;
export const MAX_QUEUED_FILES = 50;

export interface PairingStore extends TelegramStore {
  readonly createCode: (code: string) => Promise<void>;
  readonly status: InboxDependencies["status"];
  readonly takeFile: InboxDependencies["takeFile"];
  /** The chat a paired code belongs to, or null while pending, expired, unknown or email-only. */
  readonly chatForCode: (code: string) => Promise<number | null>;
  /** Marks a live code as receiving email; false when unknown or expired. */
  readonly claimForEmail: (code: string) => Promise<boolean>;
  /** Keeps an emailed file's bytes and queues it like a Telegram file, id "mail:<uuid>". */
  readonly queueEmailFile: (code: string, file: EmailFile) => Promise<void>;
  /** The bytes of a queued emailed file, once; null when gone. */
  readonly takeEmailBytes: (id: string) => Promise<string | null>;
}

interface Entry {
  chatId: number | null;
  email: boolean;
  expiresAt: number;
  files: IncomingFile[];
}

export function memoryPairingStore(now: () => number = Date.now): PairingStore {
  const codes = new Map<string, Entry>();
  const chats = new Map<number, string>();
  const blobs = new Map<string, string>();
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
      codes.set(code, {
        chatId: null,
        email: false,
        expiresAt: now() + PENDING_TTL_SECONDS * 1000,
        files: [],
      });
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
      return entry.chatId === null && !entry.email ? "pending" : "paired";
    },
    takeFile: async (code) => {
      const files = live(code)?.files ?? [];
      const file = files.shift() ?? null;
      return { file, waiting: files.length };
    },
    chatForCode: async (code) => live(code)?.chatId ?? null,
    claimForEmail: async (code) => {
      const entry = live(code);
      if (entry === undefined) {
        return false;
      }
      if (!entry.email) {
        entry.email = true;
        entry.expiresAt = Math.max(entry.expiresAt, now() + PAIRED_TTL_SECONDS * 1000);
      }
      return true;
    },
    queueEmailFile: async (code, file) => {
      const entry = live(code);
      if (entry !== undefined && entry.files.length < MAX_QUEUED_FILES) {
        const id = crypto.randomUUID();
        blobs.set(id, file.base64);
        entry.files.push({ fileId: `mail:${id}`, name: file.name, mimeType: file.mimeType });
      }
    },
    takeEmailBytes: async (id) => {
      const base64 = blobs.get(id) ?? null;
      blobs.delete(id);
      return base64;
    },
  };
}

/** The pairing store in Upstash, matching the in-memory contract; memory when Redis is absent. */
import "server-only";
import { z } from "zod";
import {
  MAX_QUEUED_FILES,
  memoryPairingStore,
  PAIRED_TTL_SECONDS,
  PENDING_TTL_SECONDS,
  type PairingStore,
} from "@/lib/telegram/store";
import { redis } from "../redis";

const fileSchema = z.object({ fileId: z.string(), name: z.string(), mimeType: z.string() });

function redisStore(client: NonNullable<typeof redis>): PairingStore {
  const codeKey = (code: string) => `tg:code:${code}`;
  const chatKey = (chatId: number) => `tg:chat:${chatId}`;
  const filesKey = (code: string) => `tg:files:${code}`;
  const mailKey = (id: string) => `mail:file:${id}`;
  return {
    createCode: async (code) => {
      await client.set(codeKey(code), "pending", { ex: PENDING_TTL_SECONDS });
    },
    claimCode: async (code, chatId) => {
      const value = await client.get<string | number>(codeKey(code));
      if (value === null) {
        return false;
      }
      // A code already used by email can still be paired with a chat.
      if (value !== "pending" && value !== "email") {
        return String(value) === String(chatId);
      }
      await client.set(codeKey(code), String(chatId), { ex: PAIRED_TTL_SECONDS });
      await client.set(chatKey(chatId), code, { ex: PAIRED_TTL_SECONDS });
      return true;
    },
    codeForChat: async (chatId) => {
      const code = await client.get<string>(chatKey(chatId));
      return code !== null && (await client.exists(codeKey(code))) === 1 ? code : null;
    },
    pushFile: async (code, file) => {
      if ((await client.llen(filesKey(code))) < MAX_QUEUED_FILES) {
        await client.rpush(filesKey(code), JSON.stringify(file));
        await client.expire(filesKey(code), PAIRED_TTL_SECONDS);
      }
    },
    status: async (code) => {
      const value = await client.get<string | number>(codeKey(code));
      if (value === null) {
        return "unknown";
      }
      return value === "pending" ? "pending" : "paired";
    },
    claimForEmail: async (code) => {
      const value = await client.get<string | number>(codeKey(code));
      if (value === null) {
        return false;
      }
      if (value === "pending") {
        await client.set(codeKey(code), "email", { ex: PAIRED_TTL_SECONDS });
      }
      return true;
    },
    queueEmailFile: async (code, file) => {
      if ((await client.llen(filesKey(code))) < MAX_QUEUED_FILES) {
        const id = crypto.randomUUID();
        await client.set(mailKey(id), file.base64, { ex: PAIRED_TTL_SECONDS });
        const queued = { fileId: `mail:${id}`, name: file.name, mimeType: file.mimeType };
        await client.rpush(filesKey(code), JSON.stringify(queued));
        await client.expire(filesKey(code), PAIRED_TTL_SECONDS);
      }
    },
    takeEmailBytes: async (id) => {
      const base64 = await client.get<string>(mailKey(id));
      await client.del(mailKey(id));
      return base64;
    },
    chatForCode: async (code) => {
      const value = await client.get<string | number>(codeKey(code));
      const chatId = value === null || value === "pending" ? Number.NaN : Number(value);
      return Number.isSafeInteger(chatId) ? chatId : null;
    },
    takeFile: async (code) => {
      const raw = await client.lpop<unknown>(filesKey(code));
      const waiting = await client.llen(filesKey(code));
      const parsed = fileSchema.safeParse(typeof raw === "string" ? JSON.parse(raw) : raw);
      return { file: parsed.success ? parsed.data : null, waiting };
    },
  };
}

export const pairingStore: PairingStore = redis === null ? memoryPairingStore() : redisStore(redis);

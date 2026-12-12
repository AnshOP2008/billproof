/**
 * The bot's whole conversation: pair with "/start CODE", then every receipt photo or PDF is
 * queued for the paired browser. Nothing is read or stored here except Telegram file ids.
 */
import { codeFromCommand } from "./pairing";
import { pickFile, telegramUpdateSchema, type IncomingFile } from "./update";

export interface TelegramStore {
  /** Links the chat to a code the browser created; false when the code is unknown or expired. */
  readonly claimCode: (code: string, chatId: number) => Promise<boolean>;
  readonly codeForChat: (chatId: number) => Promise<string | null>;
  readonly pushFile: (code: string, file: IncomingFile) => Promise<void>;
}

export interface UpdateDependencies {
  readonly store: TelegramStore;
  readonly reply: (chatId: number, text: string) => Promise<void>;
}

export const BOT_REPLIES = {
  paired: "Paired. Send receipt photos or PDFs here and they will appear in your report.",
  badCode: "That code is unknown or expired. In the app, press Connect Telegram for a new one.",
  notPaired: "First pair this chat: in the app, press Connect Telegram and send the code it shows.",
  queued: "Got it. The receipt is on its way to your report; I will reply once it is read.",
  tooLarge: "That file is over 3 MB. Send it as a photo instead.",
  unsupported: "Send a photo, an image or a PDF of the receipt.",
  help: "Send a receipt photo or PDF. To pair, send /start followed by the code from the app.",
} as const;

/** Returns quietly on anything it does not understand, so Telegram never retries an update. */
export async function handleUpdate(body: unknown, dependencies: UpdateDependencies): Promise<void> {
  const parsed = telegramUpdateSchema.safeParse(body);
  const message = parsed.success ? parsed.data.message : undefined;
  if (!parsed.success || message === undefined) {
    return;
  }
  const chatId = message.chat.id;
  const { store, reply } = dependencies;
  if (message.text !== undefined && /^\/(start|pair)/i.test(message.text.trim())) {
    const code = codeFromCommand(message.text);
    const claimed = code !== null && (await store.claimCode(code, chatId));
    await reply(chatId, claimed ? BOT_REPLIES.paired : BOT_REPLIES.badCode);
    return;
  }
  const pick = pickFile(message, parsed.data.update_id);
  if (pick.kind === "none") {
    await reply(chatId, BOT_REPLIES.help);
    return;
  }
  if (pick.kind !== "file") {
    await reply(chatId, pick.kind === "too_large" ? BOT_REPLIES.tooLarge : BOT_REPLIES.unsupported);
    return;
  }
  const code = await store.codeForChat(chatId);
  if (code === null) {
    await reply(chatId, BOT_REPLIES.notPaired);
    return;
  }
  await store.pushFile(code, pick.file);
  await reply(chatId, BOT_REPLIES.queued);
}

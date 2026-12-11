/**
 * Pairing codes link one Telegram chat to one browser. Six characters from an alphabet without
 * look-alikes (no 0/O, 1/I/L), drawn with rejection sampling so every character is equally likely.
 */
export const PAIR_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const PAIR_CODE_LENGTH = 6;
export const PAIR_CODE_PATTERN = /^[A-HJKMNP-Z2-9]{6}$/;

export function newPairCode(randomBytes: (count: number) => Uint8Array): string {
  const limit = 256 - (256 % PAIR_ALPHABET.length);
  let code = "";
  while (code.length < PAIR_CODE_LENGTH) {
    for (const byte of randomBytes(PAIR_CODE_LENGTH * 2)) {
      if (byte < limit && code.length < PAIR_CODE_LENGTH) {
        code += PAIR_ALPHABET.charAt(byte % PAIR_ALPHABET.length);
      }
    }
  }
  return code;
}

/** "/start ABC234" (the deep link form) or "/pair abc234" → the code, upper-cased. */
export function codeFromCommand(text: string): string | null {
  const [command, argument] = text.trim().split(/\s+/, 2);
  if (command === undefined || !/^\/(start|pair)(@\w+)?$/i.test(command)) {
    return null;
  }
  const code = (argument ?? "").toUpperCase();
  return PAIR_CODE_PATTERN.test(code) ? code : null;
}

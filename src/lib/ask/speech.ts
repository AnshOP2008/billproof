/**
 * Spoken questions, using the speech-to-text the browser already has (Chrome, Edge, Safari).
 * No AI provider is called for it: the browser turns the speech into text, and the text is then
 * asked exactly like a typed question. These helpers are pure so they are tested without a
 * microphone.
 */
import { MAX_QUESTION_LENGTH } from "./api";

export const SPEECH_LANGUAGES = [
  { code: "en-IN", label: "English" },
  { code: "hi-IN", label: "हिन्दी" },
] as const;
export type SpeechLanguage = (typeof SPEECH_LANGUAGES)[number]["code"];

export function isSpeechLanguage(value: string): value is SpeechLanguage {
  return SPEECH_LANGUAGES.some((language) => language.code === value);
}

/** What the browser hands back: results, each with alternatives, best first. */
export interface SpeechResults {
  readonly length: number;
  readonly [index: number]:
    | { readonly length: number; readonly [index: number]: { readonly transcript: string } }
    | undefined;
}

/** The question heard: the best guess of every result, joined, trimmed to the question limit. */
export function heardQuestion(results: SpeechResults): string {
  const parts: string[] = [];
  for (let index = 0; index < results.length; index += 1) {
    const best = results[index]?.[0]?.transcript.trim() ?? "";
    if (best !== "") {
      parts.push(best);
    }
  }
  return parts.join(" ").slice(0, MAX_QUESTION_LENGTH);
}

/** Plain words for the browser's error codes. */
export function speechErrorMessage(code: string): string {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "The microphone is blocked. Allow it from the icon in the address bar, or type the question.";
    case "no-speech":
      return "Nothing was heard. Press the microphone and ask again.";
    case "audio-capture":
      return "No microphone was found. Type the question instead.";
    case "network":
      return "The browser's speech service could not be reached. Type the question instead.";
    default:
      return "Speech could not be turned into text. Type the question instead.";
  }
}

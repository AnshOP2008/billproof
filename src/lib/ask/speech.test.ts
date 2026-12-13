import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { MAX_QUESTION_LENGTH } from "./api";
import { heardQuestion, isSpeechLanguage, speechErrorMessage, type SpeechResults } from "./speech";

const results = (...phrases: string[][]): SpeechResults =>
  phrases.map((alternatives) => alternatives.map((transcript) => ({ transcript })));

describe("spoken questions", () => {
  it("takes the best guess of each result and joins them", () => {
    expect(
      heardQuestion(results(["how much on meals", "how much on wheels"], [" in March "])),
    ).toBe("how much on meals in March");
  });

  it("keeps Hindi as it was heard", () => {
    expect(heardQuestion(results(["मार्च में यात्रा पर कितना खर्च हुआ?"]))).toBe(
      "मार्च में यात्रा पर कितना खर्च हुआ?",
    );
  });

  it("gives an empty question when nothing was heard", () => {
    expect(heardQuestion(results())).toBe("");
    expect(heardQuestion(results([], ["  "]))).toBe("");
  });

  it("never returns more than a question may hold", () => {
    fc.assert(
      fc.property(fc.array(fc.string(), { maxLength: 30 }), (phrases) => {
        const heard = heardQuestion(results(...phrases.map((phrase) => [phrase])));
        expect(heard.length).toBeLessThanOrEqual(MAX_QUESTION_LENGTH);
      }),
    );
  });

  it("knows the languages it offers and says what went wrong in plain words", () => {
    expect(isSpeechLanguage("hi-IN")).toBe(true);
    expect(isSpeechLanguage("fr-FR")).toBe(false);
    expect(speechErrorMessage("not-allowed")).toMatch(/microphone is blocked/);
    expect(speechErrorMessage("service-not-allowed")).toMatch(/microphone is blocked/);
    expect(speechErrorMessage("no-speech")).toMatch(/Nothing was heard/);
    expect(speechErrorMessage("audio-capture")).toMatch(/No microphone/);
    expect(speechErrorMessage("network")).toMatch(/could not be reached/);
    expect(speechErrorMessage("aborted")).toMatch(/Type the question/);
  });
});

"use client";
/**
 * Ask by voice. Uses the browser's own speech-to-text, so no AI provider is called for the
 * speech itself; the words heard are asked like a typed question. Hidden in browsers that
 * have no speech recognition (Firefox), where typing still works.
 */
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import {
  heardQuestion,
  isSpeechLanguage,
  speechErrorMessage,
  SPEECH_LANGUAGES,
  type SpeechLanguage,
  type SpeechResults,
} from "@/lib/ask/speech";

interface Recognizer {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { readonly results: SpeechResults }) => void) | null;
  onerror: ((event: { readonly error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type RecognizerConstructor = new () => Recognizer;

function isRecognizerConstructor(value: unknown): value is RecognizerConstructor {
  return typeof value === "function";
}

function findRecognizer(): RecognizerConstructor | null {
  const found: unknown =
    Reflect.get(window, "SpeechRecognition") ?? Reflect.get(window, "webkitSpeechRecognition");
  return isRecognizerConstructor(found) ? found : null;
}

const hasRecognizer = () => findRecognizer() !== null;
// Whether the browser can recognise speech never changes while the page is open.
const neverChanges = () => () => undefined;

interface VoiceButtonProps {
  readonly disabled: boolean;
  readonly onQuestion: (question: string) => void;
}

export function VoiceButton({ disabled, onQuestion }: VoiceButtonProps) {
  const languageId = useId();
  // Known only in the browser; the server renders nothing, so the first render matches it.
  const supported = useSyncExternalStore(neverChanges, hasRecognizer, () => false);
  const [listening, setListening] = useState(false);
  const [language, setLanguage] = useState<SpeechLanguage>("en-IN");
  const [message, setMessage] = useState("");
  const recognizer = useRef<Recognizer | null>(null);

  useEffect(
    () => () => {
      recognizer.current?.stop();
    },
    [],
  );

  function listen() {
    const Recognition = findRecognizer();
    if (Recognition === null) {
      return;
    }
    const session = new Recognition();
    session.lang = language;
    session.interimResults = false;
    session.maxAlternatives = 1;
    session.onresult = (event) => {
      const question = heardQuestion(event.results);
      setMessage(question === "" ? speechErrorMessage("no-speech") : `Heard: "${question}"`);
      if (question !== "") {
        onQuestion(question);
      }
    };
    session.onerror = (event) => {
      setMessage(speechErrorMessage(event.error));
    };
    session.onend = () => {
      setListening(false);
    };
    recognizer.current = session;
    setMessage("Listening… ask your question.");
    setListening(true);
    session.start();
  }

  if (!supported) {
    return null;
  }
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
      <button
        type="button"
        disabled={disabled}
        aria-pressed={listening}
        onClick={() => {
          if (listening) {
            recognizer.current?.stop();
          } else {
            listen();
          }
        }}
        className="rounded-full border border-blue-700 px-3 py-1 font-semibold text-blue-800 disabled:opacity-60 dark:border-blue-400 dark:text-blue-300"
      >
        <span aria-hidden="true">🎤 </span>
        {listening ? "Stop listening" : "Ask by voice"}
      </button>
      <label htmlFor={languageId}>Speak in</label>
      <select
        id={languageId}
        value={language}
        onChange={(event) => {
          const chosen = event.currentTarget.value;
          if (isSpeechLanguage(chosen)) {
            setLanguage(chosen);
          }
        }}
        className="rounded-md border border-neutral-500 bg-white px-1 py-0.5 text-neutral-950 dark:bg-neutral-900 dark:text-neutral-50"
      >
        {SPEECH_LANGUAGES.map((option) => (
          <option key={option.code} value={option.code}>
            {option.label}
          </option>
        ))}
      </select>
      <span role="status" className="font-medium">
        {message}
      </span>
      <p className="text-muted w-full">
        Your browser turns the speech into text (Chrome uses Google&apos;s speech service); the text
        is then asked like a typed question.
      </p>
    </div>
  );
}

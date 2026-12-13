"use client";
/**
 * "Take the tour": highlights each part of the screen in turn with a short explanation and
 * Back / Next. The card is not modal, so the user can try each part while it explains it.
 */
import { useCallback, useEffect, useId, useRef, useState, type RefObject } from "react";
import { useT } from "@/features/i18n/language";
import { loadSampleTrip } from "@/features/samples/load-sample";
import { errorMessage } from "@/lib/shared/guards";
import { nextVisibleStep, TOUR_STEPS, visiblePosition } from "@/lib/tour/steps";

const HIGHLIGHT = "tour-highlight";

function anchorElement(anchor: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-tour="${anchor}"]`);
}

function isVisible(anchor: string): boolean {
  return anchorElement(anchor) !== null;
}

/** Arrow keys move the tour, except while the person is typing in a field. */
function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

function smoothScroll(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}

/** Highlights the current stop's part of the screen, opening it if it is a collapsed panel. */
function useHighlight(current: number | null, cardRef: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    if (current === null) {
      return undefined;
    }
    const step = TOUR_STEPS[current];
    const element = step === undefined ? null : anchorElement(step.anchor);
    element?.classList.add(HIGHLIGHT);
    const opened = element instanceof HTMLDetailsElement && !element.open ? element : null;
    if (opened !== null) {
      opened.open = true;
    }
    if (element !== null) {
      const tall = element.getBoundingClientRect().height > window.innerHeight * 0.6;
      element.scrollIntoView({ behavior: smoothScroll(), block: tall ? "start" : "center" });
    }
    cardRef.current?.focus();
    return () => {
      element?.classList.remove(HIGHLIGHT);
      if (opened !== null) {
        opened.open = false;
      }
    };
  }, [current, cardRef]);
}

/** Esc ends the tour; the arrow keys move it, except while typing in a field. */
function useTourKeys(current: number | null, close: () => void, move: (step: 1 | -1) => void) {
  useEffect(() => {
    if (current === null) {
      return undefined;
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        close();
      } else if (event.key === "ArrowRight" && !isTyping(event.target)) {
        move(1);
      } else if (event.key === "ArrowLeft" && !isTyping(event.target)) {
        move(-1);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [current, close, move]);
}

interface GuidedTourProps {
  readonly reportCurrency: string;
  readonly hasReceipts: boolean;
}

export function GuidedTour({ reportCurrency, hasReceipts }: GuidedTourProps) {
  const t = useT();
  const [current, setCurrent] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const startRef = useRef<HTMLButtonElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  const close = useCallback(() => {
    setCurrent(null);
    setNote("");
    startRef.current?.focus();
  }, []);

  const move = useCallback(
    (direction: 1 | -1) => {
      if (current === null) {
        return;
      }
      const next = nextVisibleStep(TOUR_STEPS, current, direction, isVisible);
      if (next === null && direction === 1) {
        close();
      } else if (next !== null) {
        setNote("");
        setCurrent(next);
      }
    },
    [current, close],
  );
  useHighlight(current, cardRef);
  useTourKeys(current, close, move);

  async function loadSamples() {
    setNote("Loading the sample trip… the tour will show each part as it appears.");
    try {
      const count = await loadSampleTrip(reportCurrency);
      setNote(`Added ${count} sample receipts. Press Next to see what the AI read.`);
    } catch (error) {
      setNote(`Could not load the samples: ${errorMessage(error)}`);
    }
  }

  const step = current === null ? undefined : TOUR_STEPS[current];
  const place = current === null ? null : visiblePosition(TOUR_STEPS, current, isVisible);
  const isLast = current !== null && nextVisibleStep(TOUR_STEPS, current, 1, isVisible) === null;

  return (
    <>
      <button
        ref={startRef}
        type="button"
        onClick={() => setCurrent(nextVisibleStep(TOUR_STEPS, -1, 1, isVisible))}
        className="rounded-md border border-blue-700 px-3 py-1.5 text-sm font-semibold text-blue-800 hover:bg-blue-50 dark:border-blue-400 dark:text-blue-300 dark:hover:bg-blue-950"
      >
        {t("tour.start")}
      </button>
      {step !== undefined && place !== null ? (
        <div
          ref={cardRef}
          role="dialog"
          lang="en"
          aria-labelledby={titleId}
          tabIndex={-1}
          className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md rounded-xl border border-neutral-300 bg-white p-4 text-neutral-950 shadow-2xl sm:right-6 sm:left-auto dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-50"
        >
          <p className="text-muted text-xs font-semibold">
            Tour: stop {place.position} of {place.count}
          </p>
          <h2 id={titleId} className="mt-1 font-semibold">
            {step.title}
          </h2>
          <div className="mt-1 max-h-[45vh] overflow-y-auto">
            <p className="text-sm">{step.body}</p>
            {step.buttons === undefined ? null : (
              <dl className="mt-2 space-y-1 text-sm" aria-label="Buttons here">
                {step.buttons.map(([label, does]) => (
                  <div key={label}>
                    <dt className="inline font-semibold">{label}: </dt>
                    <dd className="inline">{does}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
          {step.anchor === "intake" && !hasReceipts ? (
            <button
              type="button"
              onClick={() => void loadSamples()}
              className="mt-2 text-sm font-semibold underline underline-offset-2"
            >
              Load the sample trip for me
            </button>
          ) : null}
          <p role="status" className="mt-1 text-sm font-medium">
            {note}
          </p>
          <div className="mt-3 flex items-center justify-between gap-2">
            <button type="button" onClick={close} className="text-sm underline underline-offset-2">
              End tour
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => move(-1)}
                disabled={place.position <= 1}
                className="rounded-md border border-neutral-500 px-3 py-1.5 text-sm font-semibold disabled:opacity-50"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => move(1)}
                className="rounded-md bg-blue-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-800"
              >
                {isLast ? "Finish" : "Next"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

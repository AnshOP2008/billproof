"use client";
/**
 * Adds receipts by file picker, drag and drop anywhere on the page, or paste. The picker is a
 * real file input behind a visible label, so it works with a keyboard and screen readers.
 */
import { useEffect, useId, useState } from "react";
import { ACCEPTED_FILES, addFiles, MAX_FILES_PER_DROP } from "@/features/intake/add-files";
import { enqueueReceipts } from "@/features/intake/queue";
import { loadSampleTrip } from "@/features/samples/load-sample";
import { errorMessage } from "@/lib/shared/guards";

interface DropZoneProps {
  readonly reportCurrency: string;
}

export function DropZone({ reportCurrency }: DropZoneProps) {
  const inputId = useId();
  const [dragging, setDragging] = useState(false);
  const [message, setMessage] = useState("");

  async function accept(files: readonly File[]) {
    if (files.length === 0) {
      return;
    }
    setMessage(`Adding ${files.length} file${files.length === 1 ? "" : "s"}…`);
    try {
      const ids = await addFiles(files);
      enqueueReceipts(ids, reportCurrency);
      setMessage(`Added ${ids.length} receipt${ids.length === 1 ? "" : "s"}. Reading now.`);
    } catch (error) {
      setMessage(`Could not add the files: ${errorMessage(error)}`);
    }
  }

  async function loadSamples() {
    setMessage("Loading the sample trip…");
    try {
      const count = await loadSampleTrip(reportCurrency);
      setMessage(
        `Added ${count} sample receipts from a trip to Bengaluru, Delhi, Berlin, Tokyo and New York.`,
      );
    } catch (error) {
      setMessage(`Could not load the samples: ${errorMessage(error)}`);
    }
  }

  usePageFileEvents(accept, setDragging);

  return (
    <section
      data-tour="intake"
      aria-labelledby={`${inputId}-label`}
      className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
        dragging
          ? "border-blue-600 bg-blue-50 dark:bg-blue-950"
          : "border-neutral-400 bg-(--surface)"
      }`}
    >
      <label
        id={`${inputId}-label`}
        htmlFor={inputId}
        className="inline-block cursor-pointer rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800"
      >
        Add receipts
      </label>
      <button
        type="button"
        onClick={() => void loadSamples()}
        className="ml-3 rounded-lg border-2 border-blue-700 px-5 py-2.5 font-semibold text-blue-800 hover:bg-blue-50 dark:border-blue-400 dark:text-blue-300 dark:hover:bg-blue-950"
      >
        Load sample trip
      </button>
      <span className="hidden pointer-coarse:inline">
        <label
          htmlFor={`${inputId}-camera`}
          className="ml-3 inline-block cursor-pointer rounded-lg border-2 border-blue-700 px-5 py-2.5 font-semibold text-blue-800 dark:border-blue-400 dark:text-blue-300"
        >
          Take a photo
        </label>
        <input
          id={`${inputId}-camera`}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          onChange={(event) => {
            const files = [...(event.currentTarget.files ?? [])];
            event.currentTarget.value = "";
            void accept(files);
          }}
        />
      </span>
      <input
        id={inputId}
        type="file"
        multiple
        accept={ACCEPTED_FILES}
        className="sr-only"
        onChange={(event) => {
          const files = [...(event.currentTarget.files ?? [])];
          event.currentTarget.value = "";
          void accept(files);
        }}
      />
      <p className="text-muted mt-3 text-sm">
        Photos, screenshots or PDFs, up to {MAX_FILES_PER_DROP} at a time. Drop them here or paste
        with Ctrl+V. Each image is sent to an AI model to be read; your receipts and report are
        stored only in this browser.
      </p>
      <p className="text-muted mt-1 text-sm">
        No receipts to hand?{" "}
        <a
          href="/samples/billproof-sample-receipts.zip"
          download
          className="font-medium text-blue-800 underline dark:text-blue-300"
        >
          Download the sample receipts
        </a>{" "}
        (11 photos in four languages, plus a blurry, a cropped and a duplicate one) and upload them
        yourself.
      </p>
      <p role="status" className="mt-2 text-sm font-medium">
        {message}
      </p>
    </section>
  );
}

/** Files pasted or dropped anywhere on the page are added, so the target never has to be hit. */
function usePageFileEvents(
  accept: (files: readonly File[]) => Promise<void>,
  setDragging: (dragging: boolean) => void,
) {
  useEffect(() => {
    function onPaste(event: ClipboardEvent) {
      const files = [...(event.clipboardData?.files ?? [])];
      if (files.length > 0) {
        event.preventDefault();
        void accept(files);
      }
    }
    function onDragOver(event: DragEvent) {
      if (event.dataTransfer?.types.includes("Files") === true) {
        event.preventDefault();
        setDragging(true);
      }
    }
    function onDragLeave(event: DragEvent) {
      if (event.relatedTarget === null) {
        setDragging(false);
      }
    }
    function onDrop(event: DragEvent) {
      const files = [...(event.dataTransfer?.files ?? [])];
      setDragging(false);
      if (files.length > 0) {
        event.preventDefault();
        void accept(files);
      }
    }
    window.addEventListener("paste", onPaste);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("paste", onPaste);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, [accept, setDragging]);
}

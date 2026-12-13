"use client";
/** The first thing a keyboard user reaches: jumps past the header to the report. */
import { useT } from "./language";

export function SkipLink() {
  const t = useT();
  return (
    <a href="#main" className="skip-link">
      {t("skip.main")}
    </a>
  );
}

"use client";
/**
 * Keeps the agent's timeline: each time the stored receipts change, the steps that moved are
 * added as events. Receipts already on screen when the page opens are taken as the starting
 * point, so a reload does not replay old work as if it were happening now.
 */
import { useEffect, useRef, useState } from "react";
import {
  appendEvents,
  clockTime,
  newEvents,
  snapshotOf,
  type ActivityEvent,
  type StepSnapshot,
} from "@/lib/pipeline/activity";
import type { ReceiptRecord } from "@/lib/pipeline/record";

export function useActivity(
  records: readonly ReceiptRecord[],
  loaded: boolean,
): readonly ActivityEvent[] {
  const snapshot = useRef<StepSnapshot | null>(null);
  const [timeline, setTimeline] = useState<readonly ActivityEvent[]>([]);
  useEffect(() => {
    if (!loaded) {
      return;
    }
    const previous = snapshot.current;
    snapshot.current = snapshotOf(records);
    if (previous === null) {
      return;
    }
    const events = newEvents(previous, records, clockTime(new Date()));
    if (events.length > 0) {
      setTimeline((current) => appendEvents(current, events));
    }
  }, [records, loaded]);
  return timeline;
}

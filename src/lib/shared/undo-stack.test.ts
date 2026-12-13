import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { popUndo, pushUndo, UNDO_LIMIT, type UndoEntry } from "./undo-stack";

const entry = (label: string): UndoEntry<number> => ({ label, snapshot: label.length });

describe("undo stack", () => {
  it("takes back the newest change first", () => {
    const stack = pushUndo(pushUndo([], entry("Removed cab")), entry("Total corrected"));
    const first = popUndo(stack);
    expect(first.entry?.label).toBe("Total corrected");
    expect(popUndo(first.rest).entry?.label).toBe("Removed cab");
  });

  it("has nothing to take back when empty", () => {
    expect(popUndo([])).toEqual({ entry: undefined, rest: [] });
  });

  it("keeps only the newest changes, never more than the limit", () => {
    fc.assert(
      fc.property(fc.array(fc.string(), { maxLength: 40 }), (labels) => {
        const stack = labels.reduce<readonly UndoEntry<number>[]>(
          (current, label) => pushUndo(current, entry(label)),
          [],
        );
        expect(stack).toHaveLength(Math.min(labels.length, UNDO_LIMIT));
        expect(stack.map((item) => item.label)).toEqual(labels.slice(-UNDO_LIMIT));
      }),
    );
  });

  it("never drops the change just made, even with a tiny limit", () => {
    expect(pushUndo([entry("a")], entry("b"), 0).map((item) => item.label)).toEqual(["b"]);
  });
});

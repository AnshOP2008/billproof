import { describe, expect, it } from "vitest";
import { nextVisibleStep, TOUR_STEPS, visiblePosition, type TourStep } from "./steps";

const steps: TourStep[] = ["a", "b", "c", "d"].map((anchor) => ({
  anchor,
  title: anchor,
  body: "",
}));
const onScreen = (visible: string[]) => (anchor: string) => visible.includes(anchor);

describe("guided tour", () => {
  it("skips stops whose part of the screen is not shown", () => {
    expect(nextVisibleStep(steps, -1, 1, onScreen(["b", "d"]))).toBe(1);
    expect(nextVisibleStep(steps, 1, 1, onScreen(["b", "d"]))).toBe(3);
    expect(nextVisibleStep(steps, 3, -1, onScreen(["b", "d"]))).toBe(1);
  });

  it("ends when no later stop is shown", () => {
    expect(nextVisibleStep(steps, 3, 1, onScreen(["a", "b", "c", "d"]))).toBeNull();
    expect(nextVisibleStep(steps, 0, -1, onScreen(["b"]))).toBeNull();
  });

  it("counts only the stops that are shown", () => {
    expect(visiblePosition(steps, 3, onScreen(["b", "d"]))).toEqual({ position: 2, count: 2 });
    expect(visiblePosition(steps, 1, onScreen(["a", "b", "c"]))).toEqual({ position: 2, count: 3 });
  });

  it("covers every part of the brief once, each with its own anchor", () => {
    const anchors = TOUR_STEPS.map((step) => step.anchor);
    expect(new Set(anchors).size).toBe(anchors.length);
    for (const anchor of ["intake", "currency", "fields", "issues", "ask", "export"]) {
      expect(anchors).toContain(anchor);
    }
  });

  it("starts with a welcome and explains the buttons of every panel that has them", () => {
    expect(TOUR_STEPS[0]?.anchor).toBe("start");
    const withButtons = TOUR_STEPS.filter((step) => (step.buttons ?? []).length > 0);
    expect(withButtons.length).toBeGreaterThanOrEqual(15);
    for (const step of withButtons) {
      for (const [label, does] of step.buttons ?? []) {
        expect(label.length).toBeGreaterThan(0);
        expect(does.endsWith(".")).toBe(true);
      }
    }
  });
});

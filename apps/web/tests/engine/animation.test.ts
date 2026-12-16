import { describe, expect, it } from "vitest";
import { animationDurationMs, easeInOutCubic } from "../../src/engine/animation.ts";

describe("animationDurationMs", () => {
  it("stretches very short communications so they stay visible", () => {
    expect(animationDurationMs(0)).toBe(600);
    expect(animationDurationMs(5)).toBeGreaterThan(600);
  });

  it("grows with the communication time", () => {
    expect(animationDurationMs(100)).toBeGreaterThan(animationDurationMs(10));
  });

  it("caps long communications", () => {
    expect(animationDurationMs(1_000_000)).toBe(2400);
  });

  it("treats negative durations as zero", () => {
    expect(animationDurationMs(-10)).toBe(600);
  });
});

describe("easeInOutCubic", () => {
  it("starts at 0, ends at 1 and passes the midpoint", () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5);
    expect(easeInOutCubic(1)).toBe(1);
  });

  it("clamps out-of-range progress", () => {
    expect(easeInOutCubic(-1)).toBe(0);
    expect(easeInOutCubic(2)).toBe(1);
  });
});

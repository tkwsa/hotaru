import { describe, expect, it } from "vitest";
import { circularLayout } from "./layout.ts";

describe("circularLayout", () => {
  it("places a single node at the center", () => {
    const positions = circularLayout(["a"], { x: 100, y: 50 }, 80);
    expect(positions.get("a")).toEqual({ x: 100, y: 50 });
  });

  it("places the first node at the top and the rest clockwise on the circle", () => {
    const positions = circularLayout(["a", "b", "c", "d"], { x: 0, y: 0 }, 10);
    expect(positions.get("a")?.x).toBeCloseTo(0);
    expect(positions.get("a")?.y).toBeCloseTo(-10);
    expect(positions.get("b")?.x).toBeCloseTo(10);
    expect(positions.get("b")?.y).toBeCloseTo(0);
    expect(positions.get("c")?.y).toBeCloseTo(10);
    expect(positions.get("d")?.x).toBeCloseTo(-10);
  });

  it("returns an empty map for no nodes", () => {
    expect(circularLayout([], { x: 0, y: 0 }, 10).size).toBe(0);
  });
});

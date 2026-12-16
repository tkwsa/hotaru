import { describe, expect, it } from "vitest";
import { distanceToSegment, findEdgeAt } from "../../src/engine/hit-test.ts";

describe("distanceToSegment", () => {
  it("measures the perpendicular distance inside the segment", () => {
    expect(distanceToSegment({ x: 5, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(3);
  });

  it("measures the distance to the nearest end outside the segment", () => {
    expect(distanceToSegment({ x: 13, y: 4 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(5);
  });

  it("handles a zero-length segment", () => {
    expect(distanceToSegment({ x: 3, y: 4 }, { x: 0, y: 0 }, { x: 0, y: 0 })).toBe(5);
  });
});

describe("findEdgeAt", () => {
  const positions = new Map([
    ["a", { x: 0, y: 0 }],
    ["b", { x: 100, y: 0 }],
    ["c", { x: 0, y: 100 }],
  ]);
  const edges = [
    { source: "a", target: "b" },
    { source: "a", target: "c" },
    { source: "a", target: "unknown" },
  ];

  it("returns the nearest edge within the tolerance", () => {
    expect(findEdgeAt({ x: 50, y: 4 }, edges, positions, 8)).toEqual({ source: "a", target: "b" });
    expect(findEdgeAt({ x: 3, y: 40 }, edges, positions, 8)).toEqual({ source: "a", target: "c" });
  });

  it("returns undefined when no edge is close enough", () => {
    expect(findEdgeAt({ x: 50, y: 50 }, edges, positions, 8)).toBeUndefined();
  });
});

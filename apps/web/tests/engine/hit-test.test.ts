import { describe, expect, it } from "vitest";
import { bendsBetween } from "../../src/engine/edge-path.ts";
import { distanceToSegment, findEdgeAt } from "../../src/engine/hit-test.ts";
import { edgeKey } from "../../src/model/topology.ts";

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
  const point = { width: 0, height: 0, radius: 0 };
  const nodeViews = new Map([
    ["a", point],
    ["b", point],
    ["c", point],
  ]);
  const edges = [
    { source: "a", target: "b" },
    { source: "a", target: "c" },
    { source: "a", target: "unknown" },
  ];

  const straight = { graph: { edges }, positions, nodeViews, routes: new Map() };

  it("returns the nearest edge within the tolerance", () => {
    expect(findEdgeAt({ x: 50, y: 4 }, straight, 8)).toEqual({ source: "a", target: "b" });
    expect(findEdgeAt({ x: 3, y: 40 }, straight, 8)).toEqual({ source: "a", target: "c" });
  });

  it("returns undefined when no edge is close enough", () => {
    expect(findEdgeAt({ x: 50, y: 50 }, straight, 8)).toBeUndefined();
  });

  it("follows the bend points of a routed edge", () => {
    // a → b bends up through (50, -60): the straight middle is no longer on the edge
    const route = bendsBetween({ x: 0, y: 0 }, { x: 100, y: 0 }, [{ x: 50, y: -60 }]);
    const routed = { ...straight, routes: new Map([[edgeKey("a", "b"), route]]) };
    expect(findEdgeAt({ x: 50, y: 0 }, routed, 8)).toBeUndefined();
    expect(findEdgeAt({ x: 50, y: -58 }, routed, 8)).toEqual({ source: "a", target: "b" });
  });
});

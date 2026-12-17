import { describe, expect, it } from "vitest";
import {
  bendsBetween,
  pathLength,
  pointAlong,
  STRAIGHT,
  vertexAt,
} from "../../src/engine/edge-path.ts";

const from = { x: 0, y: 0 };
const to = { x: 100, y: 0 };

describe("edge path", () => {
  it("restores the bend points it was built from", () => {
    const route = bendsBetween(from, to, [{ x: 30, y: -40 }]);
    expect(vertexAt(from, to, route, 1, { x: 0, y: 0 })).toEqual({ x: 30, y: -40 });
    expect(vertexAt(from, to, route, 2, { x: 0, y: 0 })).toEqual(to);
  });

  it("keeps the bends next to the edge when both ends move together", () => {
    const route = bendsBetween(from, to, [{ x: 30, y: -40 }]);
    const moved = vertexAt({ x: 10, y: 5 }, { x: 110, y: 5 }, route, 1, { x: 0, y: 0 });
    expect(moved.x).toBeCloseTo(40);
    expect(moved.y).toBeCloseTo(-35);
  });

  it("measures and walks along the polyline", () => {
    const route = bendsBetween(from, to, [
      { x: 0, y: -50 },
      { x: 100, y: -50 },
    ]);
    expect(pathLength(from, to, route)).toBeCloseTo(200);
    const out = { x: 0, y: 0 };
    pointAlong(from, to, route, 0.5, out);
    expect(out.x).toBeCloseTo(50);
    expect(out.y).toBeCloseTo(-50);
  });

  it("walks a straight edge when there are no bends", () => {
    const out = { x: 0, y: 0 };
    pointAlong(from, to, STRAIGHT, 0.25, out);
    expect(out).toEqual({ x: 25, y: 0 });
  });
});

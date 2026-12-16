import { describe, expect, it } from "vitest";
import { planLayout } from "../../src/engine/layout-plan.ts";
import type { Point } from "../../src/model/topology.ts";

function positionsOf(): Map<string, Point> {
  return new Map([
    ["a", { x: 0, y: 0 }],
    ["b", { x: 0, y: 0 }],
  ]);
}

const LAYOUT = new Map([
  ["a", { x: 10, y: 0 }],
  ["b", { x: 20, y: 0 }],
]);

describe("planLayout", () => {
  it("moves every node that has a position", () => {
    const plan = planLayout(LAYOUT, positionsOf(), new Set(), false, undefined);
    expect(plan.moves.map((move) => move.to)).toEqual([
      { x: 10, y: 0 },
      { x: 20, y: 0 },
    ]);
  });

  it("leaves the held node where it is, even after its point object was replaced", () => {
    const positions = positionsOf();
    positions.set("a", { x: 5, y: 5 });
    const plan = planLayout(LAYOUT, positions, new Set(), false, "a");
    expect(plan.moves).toEqual([{ point: positions.get("b"), to: { x: 20, y: 0 } }]);
  });
});

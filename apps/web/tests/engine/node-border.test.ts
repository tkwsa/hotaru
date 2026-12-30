import { describe, expect, it } from "vitest";
import { borderPoint, type NodeShape } from "../../src/engine/node-border.ts";
import type { Point } from "../../src/model/topology.ts";

const center = { x: 10, y: 20 };
const ROUNDED: NodeShape = { width: 140, height: 44, radius: 10 };

function border(dx: number, dy: number, shape = ROUNDED): Point {
  const toward = { x: center.x + dx, y: center.y + dy };
  const point = borderPoint({ center, shape }, toward, { x: 0, y: 0 });
  return { x: point.x - center.x, y: point.y - center.y };
}

describe("borderPoint", () => {
  it("finds the side that the line crosses", () => {
    expect(border(500, 0)).toEqual({ x: 70, y: 0 });
    expect(border(-500, 0)).toEqual({ x: -70, y: 0 });
    expect(border(0, 500)).toEqual({ x: 0, y: 22 });
    expect(border(100, -100)).toEqual({ x: 22, y: -22 });
  });

  it("stays on the rounded corner", () => {
    const { x, y } = border(700, 220);
    // 角丸の円の中心は (60, 12)
    expect(Math.hypot(x - 60, y - 12)).toBeCloseTo(10);
    expect(y / x).toBeCloseTo(220 / 700);
  });

  it("returns the center when the other end is inside the node", () => {
    expect(border(30, 5)).toEqual({ x: 0, y: 0 });
    expect(border(0, 0)).toEqual({ x: 0, y: 0 });
  });
});

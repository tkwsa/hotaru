import { describe, expect, it } from "vitest";
import { LayoutTransition } from "../../src/engine/layout-transition.ts";

describe("LayoutTransition", () => {
  it("moves points in place and finishes at the target", () => {
    const point = { x: 0, y: 0 };
    const transition = new LayoutTransition(100);
    transition.start([{ point, to: { x: 10, y: 20 } }]);
    expect(transition.step(50)).toBe(true);
    expect(point.x).toBeCloseTo(5);
    expect(point.y).toBeCloseTo(10);
    expect(transition.step(60)).toBe(true);
    expect(point).toEqual({ x: 10, y: 20 });
    expect(transition.active).toBe(false);
    expect(transition.step(10)).toBe(false);
  });

  it("stops moving a cancelled point", () => {
    const point = { x: 0, y: 0 };
    const transition = new LayoutTransition(100);
    transition.start([{ point, to: { x: 10, y: 0 } }]);
    transition.cancel(point);
    transition.step(100);
    expect(point).toEqual({ x: 0, y: 0 });
  });

  it("tells where the points will be while they are still moving", () => {
    const moving = { x: 0, y: 0 };
    const still = { x: 5, y: 5 };
    const transition = new LayoutTransition(100);
    transition.start([{ point: moving, to: { x: 100, y: 0 } }]);
    transition.step(50);
    const settled = transition.settled(
      new Map([
        ["moving", moving],
        ["still", still],
      ]),
    );
    expect([...settled.values()]).toEqual([{ x: 100, y: 0 }, still]);
  });
});

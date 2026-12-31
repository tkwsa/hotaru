import { describe, expect, it } from "vitest";
import type { Bounds } from "../../src/engine/camera.ts";
import { startNextTo } from "../../src/engine/free-place.ts";
import type { LayoutDirection } from "../../src/engine/layout-direction.ts";
import type { Point } from "../../src/model/topology.ts";

const SIZE = { width: 140, height: 44 };

function boxAt({ x, y }: Point, { width, height } = SIZE): Bounds {
  const [halfWidth, halfHeight] = [width / 2, height / 2];
  return { minX: x - halfWidth, minY: y - halfHeight, maxX: x + halfWidth, maxY: y + halfHeight };
}

function isApart(a: Bounds, b: Bounds): boolean {
  return a.maxX <= b.minX || b.maxX <= a.minX || a.maxY <= b.minY || b.maxY <= a.minY;
}

describe("startNextTo", () => {
  it.each<LayoutDirection>(["RIGHT", "DOWN"])("keeps new nodes apart (%s)", (direction) => {
    const boxes = new Map([["api", boxAt({ x: 0, y: 0 })]]);
    for (let i = 0; i < 20; i++) {
      const id = `n${i}`;
      const place = startNextTo(boxes, { source: "api", target: id }, id, direction, SIZE);
      boxes.set(id, boxAt(place));
    }
    const all = [...boxes.values()];
    for (const [i, box] of all.entries()) {
      expect(all.slice(i + 1).every((other) => isApart(box, other))).toBe(true);
    }
  });

  it("puts a caller before and a callee after, clear of a wide neighbor", () => {
    const boxes = new Map([["api", boxAt({ x: 0, y: 0 }, { width: 600, height: 44 })]]);
    const caller = startNextTo(boxes, { source: "web", target: "api" }, "web", "RIGHT", SIZE);
    expect(caller).toEqual({ x: -430, y: 0 });
    const callee = startNextTo(boxes, { source: "api", target: "db" }, "db", "RIGHT", SIZE);
    expect(callee).toEqual({ x: 430, y: 0 });
  });

  it("finds a place for both ends of a route that no one knows yet", () => {
    const boxes = new Map([["other", boxAt({ x: 0, y: 0 })]]);
    const place = startNextTo(boxes, { source: "a", target: "b" }, "a", "RIGHT", SIZE);
    expect(isApart(boxAt(place), boxAt({ x: 0, y: 0 }))).toBe(true);
  });
});

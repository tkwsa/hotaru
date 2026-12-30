import { describe, expect, it } from "vitest";
import { bendsBetween, type EdgeRoute, STRAIGHT } from "../../src/engine/bend.ts";
import { type EdgePath, pathLength, pointAlong, vertexAt } from "../../src/engine/edge-path.ts";
import type { NodeShape } from "../../src/engine/node-border.ts";
import type { Point } from "../../src/model/topology.ts";

const from = { x: 0, y: 0 };
const to = { x: 100, y: 0 };
const NO_SIZE: NodeShape = { width: 0, height: 0, radius: 0 };
const BOX: NodeShape = { width: 40, height: 20, radius: 0 };

function path(route: EdgeRoute, shape = NO_SIZE, start: Point = from, end: Point = to): EdgePath {
  return { from: { center: start, shape }, to: { center: end, shape }, route };
}

function at(edge: EdgePath, index: number): Point {
  return vertexAt(edge, index, { x: 0, y: 0 });
}

function along(edge: EdgePath, fraction: number): Point {
  const out = { x: 0, y: 0 };
  pointAlong(edge, fraction, out);
  return out;
}

describe("edge path", () => {
  it("restores the bend points it was built from", () => {
    const route = bendsBetween(from, to, [{ x: 30, y: -40 }]);
    expect(at(path(route), 1)).toEqual({ x: 30, y: -40 });
    expect(at(path(route), 2)).toEqual(to);
  });

  it("keeps the bends next to the edge when both ends move together", () => {
    const route = bendsBetween(from, to, [{ x: 30, y: -40 }]);
    const moved = at(path(route, NO_SIZE, { x: 10, y: 5 }, { x: 110, y: 5 }), 1);
    expect(moved.x).toBeCloseTo(40);
    expect(moved.y).toBeCloseTo(-35);
  });

  it("measures and walks along the polyline", () => {
    const points = [
      { x: 0, y: -50 },
      { x: 100, y: -50 },
    ];
    const edge = path(bendsBetween(from, to, points));
    expect(pathLength(edge)).toBeCloseTo(200);
    expect(along(edge, 0.5).x).toBeCloseTo(50);
    expect(along(edge, 0.5).y).toBeCloseTo(-50);
  });

  it("walks a straight edge when there are no bends", () => {
    expect(along(path(STRAIGHT), 0.25)).toEqual({ x: 25, y: 0 });
  });

  it("runs from border to border, not from center to center", () => {
    const edge = path(STRAIGHT, BOX);
    expect([at(edge, 0), at(edge, 1)]).toEqual([
      { x: 20, y: 0 },
      { x: 80, y: 0 },
    ]);
    expect(pathLength(edge)).toBe(60);
    expect([along(edge, 0), along(edge, 0.5), along(edge, 1)]).toEqual([
      { x: 20, y: 0 },
      { x: 50, y: 0 },
      { x: 80, y: 0 },
    ]);
  });

  it("leaves each node toward the nearest bend", () => {
    const edge = path(bendsBetween(from, to, [{ x: 0, y: -50 }]), BOX);
    expect(at(edge, 0)).toEqual({ x: 0, y: -10 });
    // (0, -50) から (100, 0) へ入る線は、左の辺に当たる
    expect(at(edge, 2).x).toBeCloseTo(80);
    expect(at(edge, 2).y).toBeCloseTo(-10);
  });

  it("keeps the arrow end on the border when a bend falls inside the node", () => {
    const shape = { width: 140, height: 44, radius: 10 };
    const route = bendsBetween(from, { x: 1000, y: 0 }, [
      { x: 500, y: 100 },
      { x: 900, y: 10 },
    ]);
    const target = { x: 300, y: 0 };
    const edge = path(route, shape, from, target);
    // 近づけると 2 つ目の折れ点は (270, 10) になり、終点のノードの中に入る
    const tip = at(edge, 3);
    expect(at(edge, 2)).toEqual(tip);
    expect(tip.x).toBeLessThan(target.x);
    expect(tip.y).toBeCloseTo(22);
    expect(at(edge, 1).y).toBeCloseTo(100);
  });

  it("follows a node that is dragged to the other side", () => {
    const target = { x: 100, y: 0 };
    const edge = path(STRAIGHT, BOX, from, target);
    target.x = -100;
    expect([at(edge, 0), at(edge, 1)]).toEqual([
      { x: -20, y: 0 },
      { x: -80, y: 0 },
    ]);
  });
});

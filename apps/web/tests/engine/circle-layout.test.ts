import { describe, expect, it } from "vitest";
import { circleLayout } from "../../src/engine/circle-layout.ts";
import { vertexAt } from "../../src/engine/edge-path.ts";
import { pathOf } from "../../src/engine/edge-source.ts";
import { distanceToPath } from "../../src/engine/hit-test.ts";
import type { LayoutDirection } from "../../src/engine/layout-direction.ts";
import type { TopologyEdge } from "../../src/model/topology.ts";

const SHAPE = { width: 180, height: 44, radius: 10 };

function hosts(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    id: `host-${String(index).padStart(3, "0")}`,
    ...SHAPE,
  }));
}

function allPairs(nodes: readonly { id: string }[]): TopologyEdge[] {
  return nodes.flatMap(({ id: source }) =>
    nodes.filter(({ id }) => id !== source).map(({ id: target }) => ({ source, target })),
  );
}

function lay(count: number, direction: LayoutDirection) {
  const nodes = hosts(count);
  const edges = allPairs(nodes);
  const { positions, routes } = circleLayout(nodes, edges, direction);
  const nodeViews = new Map(nodes.map(({ id }) => [id, SHAPE]));
  const paths = edges.map((edge) => {
    const path = pathOf({ positions, nodeViews, routes }, edge);
    if (path === undefined) throw new Error("missing path");
    return { edge, path };
  });
  return { positions, paths };
}

describe("circleLayout", () => {
  it.each(["RIGHT", "DOWN"] as const)("keeps lines off the other nodes (%s)", (direction) => {
    for (const count of [3, 4, 5, 8, 12]) {
      const { positions, paths } = lay(count, direction);
      for (const { edge, path } of paths) {
        for (const [id, { x, y }] of positions) {
          if (id === edge.source || id === edge.target) continue;
          for (const dx of [-0.5, 0, 0.5]) {
            for (const dy of [-0.5, 0.5]) {
              const corner = { x: x + dx * SHAPE.width, y: y + dy * SHAPE.height };
              expect(distanceToPath(corner, path)).toBeGreaterThan(5);
            }
          }
        }
      }
    }
  });

  it.each([1, 2, 30, 200])("does not overlap %i nodes", (count) => {
    const points = [...circleLayout(hosts(count), [], "RIGHT").positions.values()];
    expect(points).toHaveLength(count);
    for (const [index, a] of points.entries()) {
      for (const b of points.slice(index + 1)) {
        const isApart = Math.abs(a.x - b.x) >= SHAPE.width || Math.abs(a.y - b.y) >= SHAPE.height;
        expect(isApart).toBe(true);
      }
    }
  });

  it("separates the two directions of a pair", () => {
    const [there, back] = lay(2, "RIGHT").paths;
    if (there === undefined || back === undefined) throw new Error("missing path");
    const a = vertexAt(there.path, 1, { x: 0, y: 0 });
    expect(distanceToPath(a, back.path)).toBeCloseTo(20, 0);
  });

  it("does not depend on the order in which hosts were found", () => {
    const nodes = hosts(5);
    const { positions } = circleLayout(nodes, [], "RIGHT");
    expect(circleLayout(nodes.toReversed(), [], "RIGHT").positions).toEqual(positions);
  });
});

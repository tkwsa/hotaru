import { describe, expect, it } from "vitest";
import { focusedNodes } from "../../src/model/focus.ts";

const EDGES = [
  { source: "a", target: "b" },
  { source: "b", target: "c" },
  { source: "c", target: "d" },
];

describe("focusedNodes", () => {
  it("has the picked service with its direct peers, or both ends of a route", () => {
    expect(focusedNodes({ kind: "node", id: "b" }, EDGES)).toEqual(new Set(["a", "b", "c"]));
    expect(focusedNodes({ kind: "edge", source: "c", target: "d" }, EDGES)).toEqual(
      new Set(["c", "d"]),
    );
  });

  it("looks at what was picked, not at the filter or an incident", () => {
    const part = { nodes: new Set(["a"]), edges: new Set<string>(), isFailing: true };
    const picked = { kind: "node", id: "d" } as const;
    expect(focusedNodes({ kind: "filtered", part, picked }, EDGES)).toEqual(new Set(["c", "d"]));
    const incident = {
      kind: "incident",
      cause: "a",
      edges: new Set<string>(),
      services: new Set(["a"]),
    } as const;
    expect(focusedNodes(incident, EDGES).size).toBe(0);
    expect(focusedNodes(undefined, EDGES).size).toBe(0);
  });
});

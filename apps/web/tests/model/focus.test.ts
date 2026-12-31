import { describe, expect, it } from "vitest";
import { focusedNodes, focusOf, isSameFocus } from "../../src/model/focus.ts";

const EDGES = [
  { source: "a", target: "b" },
  { source: "b", target: "c" },
  { source: "c", target: "d" },
];
const NODE = { kind: "node", id: "d" } as const;

describe("focusOf", () => {
  it("is what was picked, not the filter or an incident", () => {
    const part = { nodes: new Set(["a"]), edges: new Set<string>(), isFailing: true };
    const incident = {
      kind: "incident",
      cause: "a",
      edges: new Set<string>(),
      services: new Set(["a"]),
    } as const;
    expect(focusOf({ kind: "filtered", part, picked: NODE })).toBe(NODE);
    expect(focusOf({ kind: "filtered", part, picked: incident })).toBeUndefined();
    expect(focusOf(incident)).toBeUndefined();
  });
});

describe("focusedNodes", () => {
  it("has the picked service first, then its direct peers, or both ends of a route", () => {
    expect([...focusedNodes(NODE, EDGES)]).toEqual(["d", "c"]);
    expect([...focusedNodes({ kind: "edge", source: "b", target: "c" }, EDGES)]).toEqual([
      "b",
      "c",
    ]);
    expect(focusedNodes(undefined, EDGES).size).toBe(0);
  });
});

describe("isSameFocus", () => {
  it("compares what is shown, not the objects", () => {
    expect(isSameFocus(NODE, { ...NODE })).toBe(true);
    expect(isSameFocus(NODE, { kind: "node", id: "a" })).toBe(false);
    expect(isSameFocus(NODE, undefined)).toBe(false);
  });
});

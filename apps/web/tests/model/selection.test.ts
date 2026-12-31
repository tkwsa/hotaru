import { describe, expect, it } from "vitest";
import { isEdgeDimmed, isEdgeHighlighted, nodeEmphasis } from "../../src/model/selection.ts";
import { edgeKey } from "../../src/model/topology.ts";

const EDGE = { source: "a", target: "b" };

describe("nodeEmphasis", () => {
  it("matches only the selected node", () => {
    expect(nodeEmphasis({ kind: "node", id: "a" }, "a")).toBe("selected");
    expect(nodeEmphasis({ kind: "node", id: "a" }, "b")).toBe("normal");
    expect(nodeEmphasis({ kind: "edge", source: "a", target: "b" }, "a")).toBe("normal");
    expect(nodeEmphasis(undefined, "a")).toBe("normal");
  });

  it("dims what an incident does not reach", () => {
    const incident = {
      kind: "incident",
      cause: "b",
      edges: new Set([edgeKey("a", "b")]),
      services: new Set(["a", "b"]),
    } as const;
    expect(["a", "b", "c"].map((id) => nodeEmphasis(incident, id))).toEqual([
      "normal",
      "cause",
      "dimmed",
    ]);
    expect(isEdgeHighlighted(incident, EDGE)).toBe(true);
    expect(isEdgeHighlighted(incident, { source: "b", target: "c" })).toBe(false);
  });
});

describe("isEdgeHighlighted", () => {
  it("highlights the selected route in its direction only", () => {
    expect(isEdgeHighlighted({ kind: "edge", source: "a", target: "b" }, EDGE)).toBe(true);
    expect(isEdgeHighlighted({ kind: "edge", source: "b", target: "a" }, EDGE)).toBe(false);
  });

  it("highlights every route connected to the selected service", () => {
    expect(isEdgeHighlighted({ kind: "node", id: "a" }, EDGE)).toBe(true);
    expect(isEdgeHighlighted({ kind: "node", id: "b" }, EDGE)).toBe(true);
    expect(isEdgeHighlighted({ kind: "node", id: "c" }, EDGE)).toBe(false);
  });

  it("highlights nothing without a selection", () => {
    expect(isEdgeHighlighted(undefined, EDGE)).toBe(false);
  });
});

describe("isEdgeDimmed", () => {
  it("dims only what is neither in the filtered part nor picked", () => {
    const part = {
      nodes: new Set(["a", "b"]),
      edges: new Set([edgeKey("a", "b")]),
      isFailing: false,
    };
    const filtered = { kind: "filtered", part, picked: { kind: "node", id: "c" } } as const;
    expect(isEdgeDimmed(filtered, EDGE)).toBe(false);
    expect(isEdgeDimmed(filtered, { source: "c", target: "d" })).toBe(false);
    expect(isEdgeDimmed(filtered, { source: "x", target: "y" })).toBe(true);
    expect(isEdgeDimmed({ kind: "node", id: "a" }, { source: "x", target: "y" })).toBe(false);
  });
});

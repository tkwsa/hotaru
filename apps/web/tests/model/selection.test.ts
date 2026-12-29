import { describe, expect, it } from "vitest";
import { isEdgeHighlighted, nodeEmphasis } from "../../src/model/selection.ts";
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

  it("highlights the routes a trace went through", () => {
    const edges = new Set([edgeKey("a", "b")]);
    expect(isEdgeHighlighted({ kind: "trace", edges }, EDGE)).toBe(true);
    expect(isEdgeHighlighted({ kind: "trace", edges }, { source: "b", target: "a" })).toBe(false);
    expect(nodeEmphasis({ kind: "trace", edges }, "a")).toBe("normal");
  });

  it("highlights nothing without a selection", () => {
    expect(isEdgeHighlighted(undefined, EDGE)).toBe(false);
  });
});

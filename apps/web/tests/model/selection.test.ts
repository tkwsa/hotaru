import { describe, expect, it } from "vitest";
import { isEdgeHighlighted, isNodeSelected } from "../../src/model/selection.ts";
import { edgeKey } from "../../src/model/topology.ts";

const EDGE = { source: "a", target: "b" };

describe("isNodeSelected", () => {
  it("matches only the selected node", () => {
    expect(isNodeSelected({ kind: "node", id: "a" }, "a")).toBe(true);
    expect(isNodeSelected({ kind: "node", id: "a" }, "b")).toBe(false);
    expect(isNodeSelected({ kind: "edge", source: "a", target: "b" }, "a")).toBe(false);
    expect(isNodeSelected(undefined, "a")).toBe(false);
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
    expect(isNodeSelected({ kind: "trace", edges }, "a")).toBe(false);
  });

  it("highlights nothing without a selection", () => {
    expect(isEdgeHighlighted(undefined, EDGE)).toBe(false);
  });
});

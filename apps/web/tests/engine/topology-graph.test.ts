import { describe, expect, it } from "vitest";
import { TopologyGraph } from "../../src/engine/topology-graph.ts";

const BASE = {
  nodes: [
    { id: "a", label: "A" },
    { id: "b", label: "B" },
  ],
  edges: [
    { source: "a", target: "b" },
    { source: "a", target: "missing" },
  ],
};

describe("TopologyGraph", () => {
  it("drops edges whose endpoints are not in the topology", () => {
    const graph = new TopologyGraph();
    graph.reset(BASE);
    expect([...graph.edges]).toEqual([{ source: "a", target: "b" }]);
  });

  it("reports nothing new for a known route", () => {
    const graph = new TopologyGraph();
    graph.reset(BASE);
    expect(graph.include({ source: "a", target: "b" })).toEqual({
      addedNodes: [],
      addedEdge: false,
    });
  });

  it("adds unknown services and routes", () => {
    const graph = new TopologyGraph();
    graph.reset(BASE);
    expect(graph.include({ source: "b", target: "c" })).toEqual({
      addedNodes: [{ id: "c", label: "c" }],
      addedEdge: true,
    });
    expect([...graph.nodes].find((node) => node.id === "c")).toEqual({ id: "c", label: "c" });
    expect([...graph.edges]).toContainEqual({ source: "b", target: "c" });
  });

  it("treats the reverse direction as a different route", () => {
    const graph = new TopologyGraph();
    graph.reset(BASE);
    expect(graph.include({ source: "b", target: "a" })).toEqual({
      addedNodes: [],
      addedEdge: true,
    });
  });

  it("adds the node of a call to itself, but no route", () => {
    const graph = new TopologyGraph();
    graph.reset(BASE);
    expect(graph.include({ source: "c", target: "c" })).toEqual({
      addedNodes: [{ id: "c", label: "c" }],
      addedEdge: false,
    });
  });

  it("labels the node of unnamed peers, whether known from the start or found later", () => {
    const look = { arrangement: "circle", unnamed: { id: "a", label: "No name" } } as const;
    const unnamed = { id: "a", label: "No name", isGroup: true };
    const graph = new TopologyGraph();
    graph.reset(BASE, look);
    expect([...graph.nodes]).toContainEqual(unnamed);
    graph.reset({ nodes: [], edges: [] }, look);
    expect(graph.include({ source: "a", target: "b" }).addedNodes).toContainEqual(unnamed);
  });
});

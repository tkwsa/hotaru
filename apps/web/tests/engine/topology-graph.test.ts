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
      addedNodes: ["c"],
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
      addedNodes: ["c"],
      addedEdge: false,
    });
  });
});

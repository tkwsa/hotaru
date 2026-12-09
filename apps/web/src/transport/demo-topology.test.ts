import { describe, expect, it } from "vitest";
import { topologyFromRoutes } from "./demo-topology.ts";

describe("topologyFromRoutes", () => {
  it("builds unique nodes and one edge per route", () => {
    const topology = topologyFromRoutes([
      { source: "a", target: "b", protocol: "http", operations: ["GET /"] },
      { source: "b", target: "c", protocol: "grpc", operations: ["Call"] },
    ]);
    expect(topology.nodes.map((node) => node.id)).toEqual(["a", "b", "c"]);
    expect(topology.edges).toEqual([
      { source: "a", target: "b" },
      { source: "b", target: "c" },
    ]);
  });
});

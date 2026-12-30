import { describe, expect, it } from "vitest";
import {
  DEMO_DISCOVERED_ROUTES,
  DEMO_INITIAL_ROUTES,
  DEMO_ROUTES,
  topologyFromRoutes,
} from "../../src/transport/demo-topology.ts";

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

describe("demo routes", () => {
  it("tell what each callee without telemetry is", () => {
    const { nodes } = topologyFromRoutes(DEMO_ROUTES);
    const kinds = nodes.filter((node) => node.kind !== undefined).map((n) => [n.id, n.kind]);
    expect(Object.fromEntries(kinds)).toEqual({
      postgres: "database",
      redis: "cache",
      "mail-provider": "unreported",
    });
  });

  it("discover at least one service that is not in the initial topology", () => {
    const initial = new Set(topologyFromRoutes(DEMO_INITIAL_ROUTES).nodes.map((node) => node.id));
    const discovered = topologyFromRoutes(DEMO_DISCOVERED_ROUTES).nodes.map((node) => node.id);
    expect(discovered.some((id) => !initial.has(id))).toBe(true);
  });
});

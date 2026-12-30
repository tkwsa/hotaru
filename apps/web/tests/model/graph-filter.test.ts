import { describe, expect, it } from "vitest";
import { failingPart, isSamePart, nearbyPart, withFilter } from "../../src/model/graph-filter.ts";
import {
  dimsOtherEdges,
  isEdgeFailed,
  isEdgeHighlighted,
  isEdgeInPart,
  nodeEmphasis,
} from "../../src/model/selection.ts";
import { edgeKey } from "../../src/model/topology.ts";
import { EMPTY_SUMMARY } from "../../src/model/traffic-summary.ts";

const WEB_API = { source: "web", target: "api" };
const API_DB = { source: "api", target: "db" };
const API_MAIL = { source: "api", target: "mail" };
const TOPOLOGY = {
  nodes: ["web", "api", "db", "mail"].map((id) => ({ id, label: id })),
  edges: [WEB_API, API_DB, API_MAIL],
};

describe("graph filter", () => {
  it("keeps failed routes and their ends", () => {
    const part = failingPart([
      { ...EMPTY_SUMMARY, ...WEB_API, count: 3 },
      { ...EMPTY_SUMMARY, ...API_DB, count: 3, errorCount: 1 },
    ]);
    expect([...part.nodes]).toEqual(["api", "db"]);
    expect([...part.edges]).toEqual([edgeKey("api", "db")]);
  });

  it("keeps a node and what it talks to directly", () => {
    expect([...nearbyPart(TOPOLOGY, "db").nodes].sort()).toEqual(["api", "db"]);
    expect(nearbyPart(TOPOLOGY, "api").edges.size).toBe(3);
    expect([...nearbyPart(TOPOLOGY, "alone").nodes]).toEqual(["alone"]);
  });

  it("tells whether the part has changed", () => {
    expect(isSamePart(nearbyPart(TOPOLOGY, "db"), nearbyPart(TOPOLOGY, "db"))).toBe(true);
    expect(isSamePart(nearbyPart(TOPOLOGY, "db"), nearbyPart(TOPOLOGY, "web"))).toBe(false);
    expect(isSamePart(undefined, nearbyPart(TOPOLOGY, "db"))).toBe(false);
  });

  it("dims the rest but never what is selected", () => {
    const highlight = withFilter({ kind: "node", id: "web" }, nearbyPart(TOPOLOGY, "db"));
    expect(["web", "api", "mail"].map((id) => nodeEmphasis(highlight, id))).toEqual([
      "selected",
      "normal",
      "dimmed",
    ]);
    expect(dimsOtherEdges(highlight)).toBe(true);
    expect([API_DB, API_MAIL].map((edge) => isEdgeInPart(highlight, edge))).toEqual([true, false]);
    expect(isEdgeHighlighted(highlight, WEB_API)).toBe(true);
  });

  it("shows an incident only within the part, except its cause", () => {
    const incident = {
      kind: "incident",
      cause: "db",
      services: new Set(["api", "web"]),
      edges: new Set([edgeKey("web", "api"), edgeKey("api", "db")]),
    } as const;
    const highlight = withFilter(incident, nearbyPart(TOPOLOGY, "web"));
    expect(["db", "api", "mail"].map((id) => nodeEmphasis(highlight, id))).toEqual([
      "cause",
      "normal",
      "dimmed",
    ]);
    expect([WEB_API, API_DB].map((edge) => isEdgeFailed(highlight, edge))).toEqual([true, false]);
  });

  it("gives way to an open trace, and does nothing without a part", () => {
    const trace = {
      kind: "trace",
      nodes: new Set<string>(),
      edges: new Set<string>(),
      failedEdges: new Set<string>(),
      dimsOthers: true,
    } as const;
    expect(withFilter(trace, nearbyPart(TOPOLOGY, "db"))).toBe(trace);
    expect(withFilter(undefined, undefined)).toBeUndefined();
  });
});

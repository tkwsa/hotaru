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
const EDGES = [WEB_API, API_DB, API_MAIL];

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
    expect([...nearbyPart(EDGES, "db").nodes].sort()).toEqual(["api", "db"]);
    expect(nearbyPart(EDGES, "api").edges.size).toBe(3);
    expect([...nearbyPart(EDGES, "alone").nodes]).toEqual(["alone"]);
  });

  it("tells whether the part has changed", () => {
    expect(isSamePart(nearbyPart(EDGES, "db"), nearbyPart(EDGES, "db"))).toBe(true);
    expect(isSamePart(nearbyPart(EDGES, "db"), nearbyPart(EDGES, "web"))).toBe(false);
    expect(isSamePart(undefined, nearbyPart(EDGES, "db"))).toBe(false);
  });

  it("dims the rest but never what is selected", () => {
    const highlight = withFilter({ kind: "node", id: "web" }, nearbyPart(EDGES, "db"));
    expect(["web", "api", "mail"].map((id) => nodeEmphasis(highlight, id))).toEqual([
      "selected",
      "normal",
      "dimmed",
    ]);
    expect(dimsOtherEdges(highlight)).toBe(true);
    expect([API_DB, API_MAIL].map((edge) => isEdgeInPart(highlight, edge))).toEqual([true, false]);
    expect(isEdgeHighlighted(highlight, WEB_API)).toBe(true);
  });

  it("keeps the ends of a selected route readable", () => {
    const highlight = withFilter({ kind: "edge", ...API_MAIL }, nearbyPart(EDGES, "web"));
    expect(["mail", "db"].map((id) => nodeEmphasis(highlight, id))).toEqual(["normal", "dimmed"]);
  });

  it("shows an incident only within the part, except its cause", () => {
    const incident = {
      kind: "incident",
      cause: "db",
      services: new Set(["api", "web"]),
      edges: new Set([edgeKey("web", "api"), edgeKey("api", "db")]),
    } as const;
    const highlight = withFilter(incident, nearbyPart(EDGES, "web"));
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
    expect(withFilter(trace, nearbyPart(EDGES, "db"))).toBe(trace);
    expect(withFilter(undefined, undefined)).toBeUndefined();
  });
});

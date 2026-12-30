import { describe, expect, it } from "vitest";
import type { CommunicationEvent } from "../../src/model/communication-event.ts";
import {
  dimsOtherEdges,
  isEdgeFailed,
  isEdgeHighlighted,
  nodeEmphasis,
} from "../../src/model/selection.ts";
import { addToTrace, createTrace } from "../../src/model/trace.ts";
import { traceHighlight, withIncident } from "../../src/model/trace-highlight.ts";
import { buildTimeline } from "../../src/model/trace-timeline.ts";

function call(
  source: string,
  target: string,
  status: CommunicationEvent["status"] = "ok",
): CommunicationEvent {
  return {
    id: `${source}-${target}`,
    traceId: "t",
    spanId: target,
    source,
    sourcePlace: { host: "node-a" },
    target,
    targetPlace: { host: target === "db" ? "node-a" : "node-b" },
    protocol: "http",
    operation: "GET",
    startedAt: 0,
    durationMs: 1,
    status,
  };
}

const QUERY = call("web", "db");
const FAILED = call("web", "api", "error");
const trace = createTrace("t");
addToTrace(trace, QUERY);
addToTrace(trace, FAILED);
const TIMELINE = buildTimeline(trace);

const INCIDENT = {
  kind: "incident",
  cause: "api",
  edges: new Set<string>(),
  services: new Set<string>(),
} as const;

describe("traceHighlight", () => {
  it("tells failed routes from the others, and dims what the trace did not pass", () => {
    const highlight = traceHighlight(TIMELINE, undefined, "service");
    expect([QUERY, FAILED].map((edge) => isEdgeHighlighted(highlight, edge))).toEqual([true, true]);
    expect([QUERY, FAILED].map((edge) => isEdgeFailed(highlight, edge))).toEqual([false, true]);
    expect(isEdgeHighlighted(highlight, { source: "api", target: "web" })).toBe(false);
    expect(["web", "other"].map((id) => nodeEmphasis(highlight, id))).toEqual(["normal", "dimmed"]);
  });

  it("does not dim anything when some calls were left out", () => {
    const highlight = traceHighlight({ ...TIMELINE, omittedCount: 1 }, undefined, "service");
    expect(nodeEmphasis(highlight, "other")).toBe("normal");
    expect(dimsOtherEdges(highlight)).toBe(false);
  });

  it("narrows the routes to the selected call but keeps the services of the trace", () => {
    const highlight = traceHighlight(TIMELINE, QUERY, "service");
    expect([QUERY, FAILED].map((edge) => isEdgeHighlighted(highlight, edge))).toEqual([
      true,
      false,
    ]);
    expect(nodeEmphasis(highlight, "api")).toBe("normal");
  });

  it("marks the host of a selected call that stays within it", () => {
    const highlight = traceHighlight(TIMELINE, QUERY, "host");
    expect(nodeEmphasis(highlight, "node-a")).toBe("selected");
    expect(nodeEmphasis(highlight, "node-b")).toBe("normal");
  });
});

describe("withIncident", () => {
  it("keeps the likely cause marked while a trace is open", () => {
    const highlight = withIncident(traceHighlight(TIMELINE, undefined, "service"), INCIDENT);
    expect(nodeEmphasis(highlight, "api")).toBe("cause");
  });

  it("shows the incident only when nothing is picked", () => {
    const service = { kind: "node", id: "web" } as const;
    expect(withIncident(service, INCIDENT)).toBe(service);
    expect(withIncident(undefined, INCIDENT)).toBe(INCIDENT);
  });
});

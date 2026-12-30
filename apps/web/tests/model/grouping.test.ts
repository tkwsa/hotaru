import { describe, expect, it } from "vitest";
import type { CommunicationEvent } from "../../src/model/communication-event.ts";
import {
  betweenHosts,
  highlightCall,
  highlightOf,
  isCallOf,
  replayBetweenHosts,
  selectionIn,
} from "../../src/model/grouping.ts";
import { servicesOn } from "../../src/model/host-stats.ts";
import { createReplay } from "../../src/model/replay.ts";
import { addToTrace, createTrace } from "../../src/model/trace.ts";
import { buildTimeline } from "../../src/model/trace-timeline.ts";
import { trafficOf } from "../../src/model/traffic-report.ts";
import { recordTraffic } from "../../src/model/traffic-stats.ts";

function call(overrides: Partial<CommunicationEvent> = {}): CommunicationEvent {
  return {
    id: "1",
    traceId: "t",
    spanId: "s",
    source: "web",
    sourcePlace: { instance: "web-1", host: "node-a" },
    target: "api",
    targetPlace: { instance: "api-1", host: "node-b" },
    protocol: "http",
    operation: "GET /",
    startedAt: 0,
    durationMs: 1,
    status: "ok",
    ...overrides,
  };
}

describe("betweenHosts", () => {
  it("puts those whose host is not known in one node", () => {
    expect(betweenHosts(call())).toMatchObject({ id: "1", source: "node-a", target: "node-b" });
    const partly = call({ sourcePlace: { instance: "web-1" }, targetPlace: undefined });
    expect(betweenHosts(partly)).toMatchObject({ source: "unknown", target: "unknown" });
  });

  it("applies to a replay without changing its clock", () => {
    const trace = createTrace("t");
    addToTrace(trace, call());
    const replay = createReplay(buildTimeline(trace), 5);
    const byHost = replayBetweenHosts(replay);
    expect(byHost.steps[0]?.event).toMatchObject({ source: "node-a", target: "node-b" });
    expect(byHost).toMatchObject({ startedAt: 5, durationMs: replay.durationMs });
  });
});

describe("selection of a host", () => {
  it("covers the calls from and to it", () => {
    expect(isCallOf({ kind: "host", id: "node-a" }, call())).toBe(true);
    expect(isCallOf({ kind: "host", id: "node-b" }, call())).toBe(true);
    expect(isCallOf({ kind: "host", id: "api" }, call())).toBe(false);
    expect(isCallOf({ kind: "node", id: "node-a" }, call())).toBe(false);
  });

  it("comes from a node of the host graph only", () => {
    const node = { kind: "node", id: "a" } as const;
    const edge = { kind: "edge", source: "a", target: "b" } as const;
    expect(selectionIn("service", node)).toBe(node);
    expect(selectionIn("service", edge)).toBe(edge);
    expect(selectionIn("host", node)).toEqual({ kind: "host", id: "a" });
    expect(selectionIn("host", edge)).toBeUndefined();
  });
});

describe("servicesOn", () => {
  it("adds up what each service received on the host, over routes and pods", () => {
    const events = [
      call(),
      call({ source: "app", targetPlace: { instance: "api-2", host: "node-b" } }),
      call({ target: "mail", status: "error" }),
      call({ target: "db", targetPlace: undefined }),
    ];
    const edges = recordTraffic(new Map(), events.map(trafficOf));
    expect(servicesOn(edges.values(), "node-b")).toEqual([
      { service: "mail", count: 1, errorCount: 1 },
      { service: "api", count: 2, errorCount: 0 },
    ]);
    // 呼び出すだけのサービスも、動いているホストに出す
    expect(servicesOn(edges.values(), "node-a")).toEqual([
      { service: "app", count: 0, errorCount: 0 },
      { service: "web", count: 0, errorCount: 0 },
    ]);
    expect(servicesOn(edges.values(), "unknown")).toEqual([
      { service: "db", count: 1, errorCount: 0 },
    ]);
  });
});

describe("highlight", () => {
  it("leaves out what was picked in the other graph", () => {
    const host = { kind: "host", id: "node-a" } as const;
    const service = { kind: "node", id: "api" } as const;
    expect(highlightOf("host", host)).toEqual({ kind: "node", id: "node-a" });
    expect(highlightOf("service", host)).toBeUndefined();
    expect(highlightOf("service", service)).toBe(service);
    expect(highlightOf("host", service)).toBeUndefined();
  });

  it("marks the host of a call that stays within it", () => {
    expect(highlightCall("service", call())).toEqual({
      kind: "edge",
      source: "web",
      target: "api",
    });
    const within = call({ targetPlace: { host: "node-a" } });
    expect(highlightCall("host", within)).toEqual({ kind: "node", id: "node-a" });
  });
});

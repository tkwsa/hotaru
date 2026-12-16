import { describe, expect, it } from "vitest";
import type { CommunicationEvent } from "../../src/model/communication-event.ts";
import { edgeKey } from "../../src/model/topology.ts";
import { type EdgeStats, recordEvent, summarizeNode } from "../../src/model/traffic-stats.ts";

function event(overrides: Partial<CommunicationEvent>): CommunicationEvent {
  return {
    id: "1",
    traceId: "t",
    spanId: "s",
    source: "a",
    target: "b",
    protocol: "http",
    operation: "GET /",
    startedAt: 0,
    durationMs: 10,
    status: "ok",
    ...overrides,
  };
}

function record(events: CommunicationEvent[]): ReadonlyMap<string, EdgeStats> {
  return events.reduce<ReadonlyMap<string, EdgeStats>>(recordEvent, new Map());
}

describe("recordEvent", () => {
  it("accumulates traffic per route", () => {
    const edges = record([
      event({ durationMs: 10 }),
      event({ durationMs: 30, status: "error", operation: "POST /" }),
    ]);
    expect(edges.get(edgeKey("a", "b"))).toEqual({
      source: "a",
      target: "b",
      protocol: "http",
      lastOperation: "POST /",
      count: 2,
      errorCount: 1,
      totalDurationMs: 40,
      maxDurationMs: 30,
    });
  });

  it("returns a new map without mutating the input", () => {
    const before = new Map<string, EdgeStats>();
    const after = recordEvent(before, event({}));
    expect(after).not.toBe(before);
    expect(before.size).toBe(0);
  });
});

describe("summarizeNode", () => {
  it("splits traffic into incoming and outgoing", () => {
    const edges = record([
      event({ source: "web", target: "api", durationMs: 20 }),
      event({ source: "api", target: "db", durationMs: 5, status: "error" }),
      event({ source: "api", target: "cache", durationMs: 1 }),
    ]);
    const stats = summarizeNode(edges.values(), "api");
    expect(stats.incoming).toEqual({
      count: 1,
      errorCount: 0,
      totalDurationMs: 20,
      maxDurationMs: 20,
    });
    expect(stats.outgoing).toEqual({
      count: 2,
      errorCount: 1,
      totalDurationMs: 6,
      maxDurationMs: 5,
    });
    expect(stats.callers).toEqual(["web"]);
    expect(stats.callees).toEqual(["cache", "db"]);
  });
});

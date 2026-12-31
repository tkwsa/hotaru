import { describe, expect, it } from "vitest";
import type { CommunicationEvent } from "../../src/model/communication-event.ts";
import { edgeKey } from "../../src/model/topology.ts";
import { trafficOf } from "../../src/model/traffic-report.ts";
import { type EdgeStats, recordTraffic, summarizeNode } from "../../src/model/traffic-stats.ts";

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
  return recordTraffic(new Map(), events.map(trafficOf));
}

describe("recordTraffic", () => {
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
      durations: new Map([
        [49, 1],
        [60, 1],
      ]),
      places: new Map([["\u0000", { place: undefined, count: 2, errorCount: 1 }]]),
      sourceHosts: new Set(["unknown"]),
    });
  });

  it("adds to what was there without mutating it, and leaves other routes as they are", () => {
    const place = { host: "node-a" };
    const before = record([event({ targetPlace: place }), event({ target: "c" })]);
    const durations = new Map([[49, 5]]);
    const traffic = {
      ...trafficOf(event({ targetPlace: place })),
      count: 5,
      errorCount: 2,
      durations,
    };
    const after = recordTraffic(before, [traffic, traffic]);
    expect(before.get(edgeKey("a", "b"))).toMatchObject({
      count: 1,
      errorCount: 0,
      durations: new Map([[49, 1]]),
    });
    expect([...(before.get(edgeKey("a", "b"))?.places.values() ?? [])]).toEqual([
      { place, count: 1, errorCount: 0 },
    ]);
    expect(after.get(edgeKey("a", "b"))).toMatchObject({
      count: 11,
      errorCount: 4,
      durations: new Map([[49, 11]]),
    });
    expect(durations).toEqual(new Map([[49, 5]]));
    expect([...(after.get(edgeKey("a", "b"))?.places.values() ?? [])]).toEqual([
      { place, count: 11, errorCount: 4 },
    ]);
    expect(after.get(edgeKey("a", "c"))).toBe(before.get(edgeKey("a", "c")));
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
      durations: new Map([[56, 1]]),
    });
    expect(stats.outgoing).toEqual({
      count: 2,
      errorCount: 1,
      totalDurationMs: 6,
      maxDurationMs: 5,
      durations: new Map([
        [42, 1],
        [25, 1],
      ]),
    });
    expect(stats.callers).toEqual(["web"]);
    expect(stats.callees).toEqual(["cache", "db"]);
  });
});

describe("summarizeNode places", () => {
  const A = { instance: "api-1", host: "node-a" };
  const B = { instance: "api-2", host: "node-b" };

  it("adds up each place over the routes, the most failing one first", () => {
    const edges = record([
      event({ source: "web", targetPlace: A }),
      event({ source: "web", targetPlace: B, status: "error" }),
      event({ source: "app", targetPlace: { ...B }, status: "error" }),
      event({ source: "app" }),
      event({ source: "b", target: "db", targetPlace: { host: "node-c" } }),
    ]);
    expect(summarizeNode(edges.values(), "b").places).toEqual([
      { place: B, count: 2, errorCount: 2 },
      { place: undefined, count: 1, errorCount: 0 },
      { place: A, count: 1, errorCount: 0 },
    ]);
  });

  it("has none if the service never told where it runs", () => {
    expect(summarizeNode(record([event({})]).values(), "b").places).toEqual([]);
    expect(summarizeNode(record([event({})]).values(), "a").places).toEqual([]);
  });

  it("puts a new broken pod above busy ones with more errors, and above a single failure", () => {
    const calls = (instance: string, ok: number, failed: number) =>
      Array.from({ length: ok + failed }, (_, i) =>
        event({ targetPlace: { instance }, status: i < failed ? "error" : "ok" }),
      );
    const busy = Array.from({ length: 11 }, (_, i) => calls(`busy-${i}`, 98, 20)).flat();
    const edges = record([...busy, ...calls("once", 0, 1), ...calls("broken", 0, 15)]);
    const names = summarizeNode(edges.values(), "b").places.map(({ place }) => place?.instance);
    expect(names.slice(0, 2)).toEqual(["broken", "once"]);
  });

  it("keeps counting when a service runs in many places", () => {
    const pods = Array.from({ length: 360 }, (_, i) =>
      event({ targetPlace: { instance: `p${i % 120}` } }),
    );
    const { places } = summarizeNode(record(pods).values(), "b");
    expect(places).toHaveLength(120);
    expect(places.every(({ count }) => count === 3)).toBe(true);
  });

  it("forgets the places not used for the longest time", () => {
    const pods = Array.from({ length: 1000 }, (_, i) =>
      event({ targetPlace: { instance: `p${i}` } }),
    );
    const edges = record([...pods, event({ targetPlace: { instance: "p0" } }), event({})]);
    const names = summarizeNode(edges.values(), "b").places.map(({ place }) => place?.instance);
    expect(names).toHaveLength(1000);
    expect(names).toContain("p0");
    expect(names).not.toContain("p1");
  });
});

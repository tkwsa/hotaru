import { beforeEach, describe, expect, it } from "vitest";
import type { CommunicationEvent } from "../../src/model/communication-event.ts";
import { trafficOf } from "../../src/model/traffic-report.ts";
import { selectEdges, useCommunicationStats } from "../../src/stores/communication-stats.ts";
import { TraceStore } from "../../src/stores/traces.ts";
import { SourceHub } from "../../src/transport/source-hub.ts";
import { ViewSource } from "../../src/transport/view-source.ts";

function call(id: string): CommunicationEvent {
  return {
    id,
    traceId: id,
    spanId: id,
    source: "a",
    target: "b",
    protocol: "http",
    operation: "GET /",
    startedAt: 0,
    durationMs: 1,
    status: "ok",
  };
}

const ROUTE = {
  selection: { kind: "node", id: "a" },
  errorsOnly: false,
  from: 0,
  limit: 10,
} as const;

describe("ViewSource", () => {
  it("replaces the live events while the past is shown", () => {
    const live = new SourceHub("open", { retain() {}, release() {} });
    const view = new ViewSource(live);
    const seen: string[] = [];
    let jumps = 0;
    view.subscribeJumps(() => {
      jumps += 1;
    });
    const stop = view.subscribeEvents((event) => seen.push(event.id));

    live.publishEvent(call("live-1"));
    view.showPast();
    live.publishEvent(call("live-2"));
    view.publishPast(call("past-1"));
    view.showLive();
    live.publishEvent(call("live-3"));
    stop();
    live.publishEvent(call("live-4"));
    view.publishPast(call("past-2"));

    expect(seen).toEqual(["live-1", "past-1", "live-3"]);
    expect(jumps).toBe(2);
    expect(live.subscriberCount).toBe(0);
  });
});

describe("TraceStore", () => {
  it("lists what is shown and keeps recording live traces", () => {
    const traces = new TraceStore();
    function listed() {
      return traces.find(ROUTE).map((trace) => trace.id);
    }
    traces.record(call("live-1"));
    traces.showPast();
    traces.record(call("live-2"));
    traces.recordPast(call("past-1"));
    expect(listed()).toEqual(["past-1"]);
    expect(traces.findById("live-2")?.id).toBe("live-2");
    expect(traces.findById("past-1")).toBeUndefined();
    traces.pin(traces.findById("live-2"));
    expect(listed()).toEqual(["past-1"]);
    traces.showPast();
    expect(listed()).toEqual([]);
    traces.showLive();
    expect(listed()).toEqual(["live-2", "live-1"]);
  });
});

describe("communication stats", () => {
  function count() {
    const [edge] = selectEdges(useCommunicationStats.getState()).values();
    return edge?.count ?? 0;
  }

  beforeEach(() => {
    useCommunicationStats.setState({ live: new Map(), past: undefined });
  });

  it("counts the past separately from the live events", () => {
    const { record, recordPast, showPast, showLive } = useCommunicationStats.getState();
    record([trafficOf(call("1"))]);
    showPast();
    expect(count()).toBe(0);
    recordPast([call("2"), call("3")]);
    record([trafficOf(call("4"))]);
    record([trafficOf(call("5"))]);
    expect(count()).toBe(2);
    showLive();
    expect(count()).toBe(3);
  });
});

import { beforeEach, describe, expect, it } from "vitest";
import type { CommunicationEvent } from "../../src/model/communication-event.ts";
import {
  betweenHosts,
  isCallOf,
  replayBetweenHosts,
  selectionIn,
} from "../../src/model/grouping.ts";
import { servicesOn } from "../../src/model/host-stats.ts";
import { createReplay } from "../../src/model/replay.ts";
import { addToTrace, buildTimeline, createTrace } from "../../src/model/trace.ts";
import { type EdgeStats, recordEvent } from "../../src/model/traffic-stats.ts";
import { hostTopology, useGrouping } from "../../src/stores/grouping.ts";
import { createHostSource } from "../../src/transport/host-source.ts";
import { SourceHub } from "../../src/transport/source-hub.ts";
import { ViewSource } from "../../src/transport/view-source.ts";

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
    const edges = events.reduce<ReadonlyMap<string, EdgeStats>>(recordEvent, new Map());
    expect(servicesOn(edges.values(), "node-b")).toEqual([
      { service: "mail", count: 1, errorCount: 1 },
      { service: "api", count: 2, errorCount: 0 },
    ]);
    expect(servicesOn(edges.values(), "unknown")).toEqual([
      { service: "db", count: 1, errorCount: 0 },
    ]);
  });
});

describe("host graph", () => {
  beforeEach(() => {
    useGrouping.setState({ hostEdges: new Map(), hasHosts: false });
  });

  it("is offered once a host is known, and keeps every host seen", () => {
    const { record } = useGrouping.getState();
    record(call({ sourcePlace: undefined, targetPlace: undefined }));
    expect(useGrouping.getState().hasHosts).toBe(false);
    record(call());
    record(call({ sourcePlace: { host: "node-c" }, targetPlace: { host: "node-c" } }));
    expect(useGrouping.getState().hasHosts).toBe(true);
    const { nodes, edges } = hostTopology();
    expect(nodes.map((node) => node.id)).toEqual(["unknown", "node-a", "node-b", "node-c"]);
    expect(edges).toEqual([{ source: "node-a", target: "node-b" }]);
  });

  it("follows the view, live or past", () => {
    const live = new SourceHub("open", { retain() {}, release() {} });
    const view = new ViewSource(live);
    const seen: string[] = [];
    const stop = createHostSource(view, hostTopology).subscribeEvents(({ source, target }) =>
      seen.push(`${source}-${target}`),
    );
    live.publishEvent(call());
    view.showPast();
    live.publishEvent(call());
    view.publishPast(call({ targetPlace: { host: "node-c" } }));
    stop();
    expect(seen).toEqual(["node-a-node-b", "node-a-node-c"]);
    expect(live.subscriberCount).toBe(0);
  });
});

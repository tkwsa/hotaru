import { beforeEach, describe, expect, it } from "vitest";
import type { CommunicationEvent } from "../../src/model/communication-event.ts";
import { SeenRoutes } from "../../src/model/seen-routes.ts";
import type { Topology } from "../../src/model/topology.ts";
import { reportOf } from "../../src/model/traffic-report.ts";
import { forgetServiceRoutes, recordRoutes, SEEN, useGrouping } from "../../src/stores/grouping.ts";
import { playPast, showPast } from "../../src/stores/past-view.ts";
import { createHostSource, createServiceSource } from "../../src/transport/graph-source.ts";
import { SourceHub } from "../../src/transport/source-hub.ts";
import { ViewSource } from "../../src/transport/view-source.ts";

const EMPTY: Topology = { nodes: [], edges: [] };

function call(source: string, target: string, from?: string, to?: string): CommunicationEvent {
  return {
    id: "1",
    traceId: "t",
    spanId: "s",
    source,
    sourcePlace: from === undefined ? undefined : { host: from },
    target,
    targetPlace: to === undefined ? undefined : { host: to },
    protocol: "http",
    operation: "GET /",
    startedAt: 0,
    durationMs: 1,
    status: "ok",
  };
}

function connect() {
  const live = new SourceHub("open", { retain() {}, release() {} });
  live.subscribeTopology(forgetServiceRoutes);
  live.subscribeTraffic(({ routes }) => routes.forEach(recordRoutes));
  return { live, view: new ViewSource(live) };
}

function idsOf({ nodes }: Topology): string[] {
  return nodes.map((node) => node.id);
}

beforeEach(() => {
  SEEN.service.clear();
  SEEN.host.clear();
  useGrouping.setState({ hasHosts: false });
});

describe("createServiceSource", () => {
  it("brings back what was found after the snapshot when subscribed again", () => {
    const { live, view } = connect();
    const graph = createServiceSource(view, SEEN.service);
    live.publishTopology(EMPTY);
    live.publishTraffic(reportOf(call("web", "api")));
    const seen: Topology[] = [];
    graph.subscribeTopology((topology) => seen.push(topology));
    expect(seen[0]?.edges).toEqual([{ source: "web", target: "api" }]);
    expect(seen.map(idsOf)).toEqual([["web", "api"]]);

    // サーバーが再起動したら、新しいスナップショットだけになる
    live.publishTopology(EMPTY);
    graph.subscribeTopology((topology) => seen.push(topology));
    expect(seen.slice(1)).toEqual([EMPTY, EMPTY]);
  });
});

describe("createHostSource", () => {
  it("starts with every host seen and follows the view, live or past", () => {
    const { live, view } = connect();
    live.publishTraffic(reportOf(call("web", "api", "node-a", "node-b")));
    live.publishTraffic(reportOf(call("api", "db", "node-c", "node-c")));
    const graph = createHostSource(view, SEEN.host);
    const topologies: Topology[] = [];
    graph.subscribeTopology((topology) => topologies.push(topology));
    expect(topologies.map(idsOf)).toEqual([["node-a", "node-b", "node-c"]]);
    expect(topologies[0]?.edges).toEqual([{ source: "node-a", target: "node-b" }]);

    const seen: string[] = [];
    graph.subscribeEvents(({ source, target }) => seen.push(`${source}>${target}`));
    live.publishEvent(call("web", "api", "node-a", "node-b"));
    view.showPast();
    live.publishEvent(call("web", "api", "node-a", "node-b"));
    view.publishPast(call("web", "api", "node-a"));
    expect(seen).toEqual(["node-a>node-b", "node-a>unknown"]);
  });
});

describe("subscribeRoutes", () => {
  it("tells the routes that were never drawn, but not while the past is shown", () => {
    const { live, view } = connect();
    const services: unknown[] = [];
    const hosts: unknown[] = [];
    createServiceSource(view, SEEN.service).subscribeRoutes((route) => services.push(route.target));
    createHostSource(view, SEEN.host).subscribeRoutes((route) => hosts.push(route));
    live.publishTraffic(reportOf(call("web", "api", "node-a", "node-b")));
    view.showPast();
    live.publishTraffic(reportOf(call("web", "db")));
    expect(services).toEqual(["api"]);
    expect(hosts).toEqual([{ source: "node-a", target: "node-b" }]);
  });
});

describe("hasHosts", () => {
  it("turns on once a host is known, also from the past", () => {
    const { live, view } = connect();
    live.publishTraffic(reportOf(call("web", "api")));
    expect(useGrouping.getState().hasHosts).toBe(false);
    showPast(view);
    playPast(view, [call("web", "api", undefined, "node-b")]);
    expect(useGrouping.getState().hasHosts).toBe(true);
    expect(idsOf(SEEN.host.addTo(EMPTY))).toEqual(["unknown", "node-b"]);
  });
});

describe("SeenRoutes", () => {
  it("forgets the routes not used for the longest", () => {
    const routes = new SeenRoutes();
    for (let i = 0; i < 1000; i++) {
      routes.include({ source: "a", target: `b${i}` });
    }
    routes.include({ source: "a", target: "b0" });
    routes.include({ source: "a", target: "new" });
    const targets = routes.addTo(EMPTY).edges.map((edge) => edge.target);
    expect(targets).toHaveLength(1000);
    expect(targets).toContain("b0");
    expect(targets).toContain("new");
    expect(targets).not.toContain("b1");
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { trafficOf } from "../../src/model/traffic-report.ts";
import { selectEdges, useCommunicationStats } from "../../src/stores/communication-stats.ts";
import {
  followConnection,
  recordLiveTraffic,
  selectDrawnPercent,
  useDrawing,
} from "../../src/stores/live-traffic.ts";
import {
  selectRecent,
  startRefreshing,
  useRecentTraffic,
} from "../../src/stores/recent-traffic.ts";

const ROUTE = trafficOf({
  id: "1",
  traceId: "t",
  spanId: "s",
  source: "web",
  target: "api",
  protocol: "http",
  operation: "GET /",
  startedAt: 0,
  durationMs: 1,
  status: "ok",
});

function report(calls: number, heldBack: number): void {
  const routes = calls === 0 ? [] : [{ ...ROUTE, count: calls }];
  recordLiveTraffic({ calls, heldBack, routes });
}

function drawnPercent(): number | undefined {
  return selectDrawnPercent(useDrawing.getState());
}

beforeEach(() => {
  useDrawing.setState({ reports: [] });
  useCommunicationStats.setState({ live: new Map(), past: undefined });
});

describe("the recent traffic", () => {
  it("is forgotten when the connection is lost", () => {
    vi.useFakeTimers();
    const stop = startRefreshing();
    report(5, 0);
    vi.advanceTimersByTime(1000);
    expect(selectRecent(useRecentTraffic.getState())).toMatchObject({ routes: [{ count: 5 }] });
    followConnection("reconnecting");
    expect(selectRecent(useRecentTraffic.getState())).toBeUndefined();
    stop();
    vi.useRealTimers();
  });
});

describe("recordLiveTraffic", () => {
  it("counts the calls that were not drawn", () => {
    report(500, 372);
    const [edge] = selectEdges(useCommunicationStats.getState()).values();
    expect(edge?.count).toBe(500);
    expect(drawnPercent()).toBe(26);
  });

  it("tells the share over the last 10 reports, then stops once all are drawn", () => {
    report(100, 0);
    expect(drawnPercent()).toBeUndefined();
    report(500, 400);
    report(500, 0);
    expect(drawnPercent()).toBe(60);
    for (let i = 0; i < 8; i++) report(0, 0);
    expect(drawnPercent()).toBe(60);
    report(0, 0);
    expect(drawnPercent()).toBeUndefined();
  });

  it("forgets the share when the connection is lost", () => {
    report(500, 400);
    followConnection("open");
    expect(drawnPercent()).toBe(20);
    followConnection("reconnecting");
    expect(drawnPercent()).toBeUndefined();
  });

  it("never claims that everything was drawn while some was not", () => {
    report(10_000, 1);
    expect(drawnPercent()).toBe(99);
  });
});

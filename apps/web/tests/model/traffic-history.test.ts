import { describe, expect, it } from "vitest";
import { latencyOf } from "../../src/model/latency.ts";
import { SPAN_COUNT, SPAN_MS, TrafficHistory } from "../../src/model/traffic-history.ts";
import type { RouteTraffic } from "../../src/model/traffic-report.ts";

const START = SPAN_MS * 1000;

function route(target: string, count: number, bucket = 49): RouteTraffic {
  const totals = { count, errorCount: 1, totalDurationMs: count * 10, maxDurationMs: 10_000 };
  const durations = new Map([[bucket, count]]);
  return { source: "web", target, protocol: "http", lastOperation: "GET /", ...totals, durations };
}

function countsOf(history: TrafficHistory, now: number, ends = {}): (number | undefined)[] {
  return history.read(ends, now).map((span) => span.summary?.count);
}

describe("TrafficHistory", () => {
  it("splits calls at the boundary of a span, oldest first", () => {
    const history = new TrafficHistory();
    history.add([route("api", 2)], START);
    history.add([route("api", 3)], START + SPAN_MS - 1);
    history.add([route("api", 4)], START + SPAN_MS);
    const spans = history.read({}, START + SPAN_MS);
    expect(spans).toHaveLength(SPAN_COUNT);
    expect(spans.slice(-2).map((span) => [span.startedAt, span.summary?.count])).toEqual([
      [START, 5],
      [START + SPAN_MS, 4],
    ]);
  });

  it("tells no calls from no record", () => {
    const history = new TrafficHistory();
    history.add([route("api", 2)], START);
    history.add([], START + SPAN_MS * 2);
    expect(countsOf(history, START + SPAN_MS * 2).slice(-3)).toEqual([2, undefined, 0]);
    expect(countsOf(history, START, { target: "db" }).at(-1)).toBe(0);
  });

  it("forgets what is older than 10 minutes", () => {
    const history = new TrafficHistory();
    history.add([route("api", 2)], START);
    const last = START + SPAN_MS * (SPAN_COUNT - 1);
    history.add([], last);
    expect(countsOf(history, last)[0]).toBe(2);
    history.add([], last + SPAN_MS);
    expect(countsOf(history, last)[0]).toBeUndefined();
  });

  it("does not count twice when the clock goes back and catches up", () => {
    const history = new TrafficHistory();
    history.add([route("api", 2)], START + SPAN_MS);
    history.add([route("api", 3)], START);
    history.add([route("api", 4)], START + SPAN_MS);
    expect(countsOf(history, START + SPAN_MS).slice(-2)).toEqual([3, 4]);
  });

  it("sums one route over the spans that ended in time", () => {
    const history = new TrafficHistory();
    history.add([route("api", 1), route("db", 8)], START);
    history.add([route("api", 2)], START + SPAN_MS);
    history.add([route("api", 4)], START + SPAN_MS * 2);
    const edge = { source: "web", target: "api" };
    expect(history.sumBefore(edge, START + SPAN_MS * 2).count).toBe(3);
    expect(history.sumBefore(edge, START + SPAN_MS * 2 - 1).count).toBe(1);
    expect(history.sumBefore(edge, START).count).toBe(0);
  });

  it("finds the p95 of a span over all its routes", () => {
    const history = new TrafficHistory();
    history.add([route("api", 90, 49), route("db", 10, 73)], START);
    const [all, api] = [{}, { target: "api" }].map((ends) => history.read(ends, START).at(-1));
    expect(all?.summary && latencyOf(all.summary, 95)).toBeCloseTo(100, -1);
    expect(api?.summary && latencyOf(api.summary, 95)).toBeCloseTo(10, 0);
  });
});

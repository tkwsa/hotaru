import { describe, expect, it } from "vitest";
import { bucketOf } from "../../src/model/durations.ts";
import type { RouteTotals } from "../../src/model/route-totals.ts";
import { type FindUsual, SlowRouteDetector } from "../../src/model/slow-routes.ts";
import { edgeKey } from "../../src/model/topology.ts";
import type { RecentTraffic } from "../../src/model/traffic-window.ts";

const KEY = edgeKey("web", "api");
const MINUTE = 60_000;

function calls(ms: number, count = 100): RouteTotals {
  const totals = { count, errorCount: 0, totalDurationMs: ms * count, maxDurationMs: ms };
  return { source: "web", target: "api", ...totals, durations: new Map([[bucketOf(ms), count]]) };
}

function recent(...routes: RouteTotals[]): RecentTraffic {
  return { seconds: 30, routes };
}

function detectorFor(usual: () => ReturnType<FindUsual>): SlowRouteDetector {
  return new SlowRouteDetector(usual);
}

describe("SlowRouteDetector", () => {
  it.each([
    ["twice the usual and 100 ms more", 200, 500, true],
    ["less than twice", 1000, 1700, false],
    ["less than 100 ms more", 10, 90, false],
    ["as fast as usual", 200, 200, false],
  ])("takes %s for slow or not", (_, usual, latency, isSlow) => {
    const detector = detectorFor(() => calls(usual));
    expect(detector.check(recent(calls(latency)), 0).has(KEY)).toBe(isSlow);
  });

  it("does not judge from fewer than 20 calls on either side", () => {
    expect(detectorFor(() => calls(10)).check(recent(calls(900, 19)), 0).size).toBe(0);
    expect(detectorFor(() => calls(10, 19)).check(recent(calls(900)), 0).size).toBe(0);
    expect(detectorFor(() => undefined).check(recent(calls(900)), 0).size).toBe(0);
  });

  it("keeps the usual it was found with, until it lasts 10 minutes", () => {
    let usual = calls(10);
    const detector = detectorFor(() => usual);
    expect(detector.check(recent(calls(900)), 0).size).toBe(1);
    usual = calls(900);
    expect(detector.check(recent(calls(900)), 9 * MINUTE).size).toBe(1);
    expect(detector.check(recent(calls(900)), 10 * MINUTE).size).toBe(0);
    expect(detector.check(recent(calls(900)), 11 * MINUTE).size).toBe(0);
  });

  it("goes on without a gap after 10 minutes when the usual is known for sure", () => {
    const detector = detectorFor(() => calls(10));
    for (const now of [0, 10 * MINUTE, 20 * MINUTE]) {
      expect(detector.check(recent(calls(900)), now).size).toBe(1);
    }
  });

  it("ends when the route is fast again or has no calls, but not when calls are few", () => {
    const detector = detectorFor(() => calls(10));
    detector.check(recent(calls(900)), 0);
    expect(detector.check(recent(calls(900, 5)), 1000).size).toBe(1);
    expect(detector.check(recent(calls(10, 5)), 2000).size).toBe(0);
    detector.check(recent(calls(900)), 3000);
    expect(detector.check(recent(), 4000).size).toBe(0);
  });

  it("finds the same slowness again after a break, though the history has become slow", () => {
    let usual = calls(10);
    const detector = detectorFor(() => usual);
    detector.check(recent(calls(900)), 0);
    usual = calls(900);
    expect(detector.check(recent(calls(10)), 2 * MINUTE).size).toBe(0);
    expect(detector.check(recent(calls(900)), 9 * MINUTE).size).toBe(1);
    expect(detector.check(recent(calls(900)), 18 * MINUTE).size).toBe(1);
    expect(detector.check(recent(calls(900)), 19 * MINUTE).size).toBe(0);
  });

  it("says nothing without a connection, and goes on after it before the calls arrive", () => {
    let usual = calls(10);
    const detector = detectorFor(() => usual);
    detector.check(recent(calls(900)), 0);
    usual = calls(900);
    expect(detector.check(undefined, 1000).size).toBe(0);
    expect(detector.check({ seconds: 1, routes: [] }, 2000).size).toBe(1);
    expect(detector.check({ seconds: 2, routes: [calls(900, 5)] }, 3000).size).toBe(1);
  });
});

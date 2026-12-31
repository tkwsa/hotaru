import { describe, expect, it } from "vitest";
import { sumCalls, sumTraffic } from "../../src/model/sum-traffic.ts";
import type { RouteTraffic } from "../../src/model/traffic-report.ts";
import { TrafficWindow } from "../../src/model/traffic-window.ts";

function route(source: string, target: string, count: number, errorCount = 0): RouteTraffic {
  const durations = new Map([[49, count]]);
  const totals = { count, errorCount, totalDurationMs: count * 10, maxDurationMs: 10, durations };
  return { source, target, protocol: "http", lastOperation: "GET /", ...totals };
}

const START = 1_000_000;

describe("TrafficWindow", () => {
  it("knows nothing until a second has passed", () => {
    const window = new TrafficWindow();
    expect(window.read(START)).toBeUndefined();
    window.add([], START);
    expect(window.read(START + 999)).toBeUndefined();
    expect(window.read(START + 1000)).toEqual({ seconds: 1, routes: [] });
  });

  it("tells a steady rate from the first second, whenever it is read", () => {
    const window = new TrafficWindow();
    for (let second = 0; second < 40; second++) {
      window.add([route("web", "api", 100)], START + second * 1000 + 900);
      for (const offset of [0, 200, 950]) {
        const recent = window.read(START + (second + 1) * 1000 + offset - 100);
        if (recent !== undefined) {
          expect(sumTraffic(recent.routes).count / recent.seconds).toBe(100);
        }
      }
    }
    expect(window.read(START + 40_000)?.seconds).toBe(30);
  });

  it("adds up the routes", () => {
    const window = new TrafficWindow();
    window.add([route("web", "api", 2, 1), route("api", "db", 1)], START);
    window.add([route("web", "api", 3)], START + 2000);
    const routes = window.read(START + 3000)?.routes ?? [];
    expect(routes).toHaveLength(2);
    expect(sumTraffic(routes, { target: "api" })).toEqual({
      count: 5,
      errorCount: 1,
      totalDurationMs: 50,
      maxDurationMs: 10,
      durations: new Map([[49, 5]]),
    });
  });

  it("reads the same again, without adding to what it keeps", () => {
    const window = new TrafficWindow();
    window.add([route("web", "api", 2)], START);
    window.add([route("web", "api", 3)], START + 1000);
    const first = window.read(START + 2000);
    expect(window.read(START + 2000)).toEqual(first);
    expect(first?.routes[0]?.durations).toEqual(new Map([[49, 5]]));
  });

  it("forgets calls after 30 seconds while empty reports arrive", () => {
    const window = new TrafficWindow();
    window.add([route("web", "api", 2)], START);
    for (let second = 1; second <= 30; second++) window.add([], START + second * 1000);
    expect(window.read(START + 30_000)?.routes).toHaveLength(1);
    expect(window.read(START + 31_000)).toEqual({ seconds: 30, routes: [] });
  });

  it("does not take silence for no calls, and starts over after it", () => {
    const window = new TrafficWindow();
    window.add([route("web", "api", 2)], START);
    expect(window.read(START + 5000)).toBeDefined();
    expect(window.read(START + 5001)).toBeUndefined();
    window.add([route("web", "api", 1)], START + 9000);
    expect(window.read(START + 10_000)).toMatchObject({ seconds: 1, routes: [{ count: 1 }] });
  });
});

describe("sumTraffic", () => {
  it("sums everything, one side, or one route", () => {
    const routes = [route("web", "api", 1), route("api", "db", 2), route("app", "db", 4)];
    expect(sumTraffic(routes).count).toBe(7);
    expect(sumCalls(routes)).toEqual({ count: 7, errorCount: 0 });
    expect(sumTraffic(routes, { source: "api" }).count).toBe(2);
    expect(sumTraffic(routes, { target: "db" }).count).toBe(6);
    expect(sumTraffic(routes, { source: "app", target: "db" }).count).toBe(4);
  });
});

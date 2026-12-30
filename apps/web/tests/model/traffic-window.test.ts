import { describe, expect, it } from "vitest";
import type { RouteTraffic } from "../../src/model/traffic-report.ts";
import { sumTraffic, TrafficWindow } from "../../src/model/traffic-window.ts";

function route(source: string, target: string, count: number, errorCount = 0): RouteTraffic {
  const totals = { count, errorCount, totalDurationMs: count * 10, maxDurationMs: 10 };
  return { source, target, protocol: "http", lastOperation: "GET /", ...totals };
}

const START = 1_000_000;

describe("TrafficWindow", () => {
  it("knows nothing until a report arrives", () => {
    const window = new TrafficWindow();
    expect(window.read(START)).toBeUndefined();
    window.add([], START);
    expect(window.read(START)).toEqual({ seconds: 1, routes: [] });
  });

  it("adds up the routes and tells how long it has counted", () => {
    const window = new TrafficWindow();
    window.add([route("web", "api", 2, 1), route("api", "db", 1)], START);
    window.add([route("web", "api", 3)], START + 11_000);
    const recent = window.read(START + 11_500);
    expect(recent?.seconds).toBe(12);
    expect(recent?.routes).toHaveLength(2);
    expect(sumTraffic(recent?.routes ?? [], { target: "api" })).toEqual({
      count: 5,
      errorCount: 1,
      totalDurationMs: 50,
      maxDurationMs: 10,
    });
  });

  it("forgets calls after 30 seconds even if no more arrive", () => {
    const window = new TrafficWindow();
    window.add([route("web", "api", 2)], START);
    expect(window.read(START + 29_999)?.routes).toHaveLength(1);
    expect(window.read(START + 30_000)).toEqual({ seconds: 30, routes: [] });
  });

  it("counts from the start again after the connection was lost", () => {
    const window = new TrafficWindow();
    window.add([route("web", "api", 2)], START);
    window.clear();
    expect(window.read(START + 5000)).toBeUndefined();
    window.add([route("web", "api", 1)], START + 9000);
    expect(window.read(START + 9000)).toMatchObject({ seconds: 1, routes: [{ count: 1 }] });
  });
});

describe("sumTraffic", () => {
  it("sums everything, one side, or one route", () => {
    const routes = [route("web", "api", 1), route("api", "db", 2), route("app", "db", 4)];
    expect(sumTraffic(routes).count).toBe(7);
    expect(sumTraffic(routes, { source: "api" }).count).toBe(2);
    expect(sumTraffic(routes, { target: "db" }).count).toBe(6);
    expect(sumTraffic(routes, { source: "app", target: "db" }).count).toBe(4);
  });
});

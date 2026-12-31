import { describe, expect, it } from "vitest";
import { addRoute, type RouteDraft } from "../../src/model/route-totals.ts";
import { SlowRouteDetector } from "../../src/model/slow-routes.ts";
import { trafficOf } from "../../src/model/traffic-report.ts";
import type { DemoTrouble } from "../../src/transport/demo-faults.ts";
import { DEMO_ROUTES } from "../../src/transport/demo-topology.ts";
import { createDemoUsual } from "../../src/transport/demo-usual.ts";
import { createDummyTrace } from "../../src/transport/dummy-trace.ts";

/** 固定の種の乱数。結果が毎回同じになる */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const USUAL = createDemoUsual(seeded(100));

function slowRoutes(seed: number, trouble?: DemoTrouble): string[] {
  const totals = new Map<string, RouteDraft>();
  const config = { routes: DEMO_ROUTES, errorRate: 0, random: seeded(seed), now: () => 0 };
  for (let sequence = 0; sequence < 60; sequence++) {
    for (const event of createDummyTrace(sequence, { ...config, trouble: () => trouble })) {
      addRoute(totals, trafficOf(event));
    }
  }
  const slow = new SlowRouteDetector(USUAL).check({ seconds: 30, routes: [...totals.values()] }, 0);
  return [...slow.values()].map(({ source, target }) => `${source} > ${target}`);
}

describe("createDemoUsual", () => {
  it("finds only the slow payments and the calls that wait for them", () => {
    const slow = slowRoutes(1, { service: "payment-service", kind: "slow" });
    expect(slow).toContain("order-service > payment-service");
    expect(slow).toContain("api-gateway > order-service");
    expect(slow).not.toContain("order-service > inventory-service");
  });

  it("finds nothing slow in a normal demo", () => {
    for (let seed = 1; seed <= 50; seed++) {
      expect(slowRoutes(seed)).toEqual([]);
    }
  });
});

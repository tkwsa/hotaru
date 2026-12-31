import { addRoute, type RouteDraft } from "../model/route-totals.ts";
import type { FindUsual } from "../model/slow-routes.ts";
import { edgeKey } from "../model/topology.ts";
import { trafficOf } from "../model/traffic-report.ts";
import { DEMO_ROUTES } from "./demo-topology.ts";
import { createDummyTrace } from "./dummy-trace.ts";

const SAMPLE_TRACES = 500;

function sampleUsual(random: () => number): Map<string, RouteDraft> {
  const totals = new Map<string, RouteDraft>();
  const config = { routes: DEMO_ROUTES, errorRate: 0, random, now: Date.now };
  for (let sequence = 0; sequence < SAMPLE_TRACES; sequence++) {
    for (const event of createDummyTrace(sequence, config)) {
      addRoute(totals, trafficOf(event));
    }
  }
  return totals;
}

/**
 * デモの、不調の無いときの通信。遅いシナリオをリンクから開くと最初から遅く、
 * 比べる普段の通信が届いていないので、代わりに作っておく
 */
export function createDemoUsual(random: () => number = Math.random): FindUsual {
  let usual: Map<string, RouteDraft> | undefined;
  return function findDemoUsual({ source, target }) {
    usual ??= sampleUsual(random);
    return usual.get(edgeKey(source, target));
  };
}

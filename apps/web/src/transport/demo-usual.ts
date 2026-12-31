import { addRoute, type RouteDraft } from "../model/route-totals.ts";
import { edgeKey, type TopologyEdge } from "../model/topology.ts";
import { trafficOf } from "../model/traffic-report.ts";
import type { TrafficSummary } from "../model/traffic-summary.ts";
import { DEMO_ROUTES } from "./demo-topology.ts";
import { createDummyTrace } from "./dummy-trace.ts";

const SAMPLE_TRACES = 500;
let usual: Map<string, RouteDraft> | undefined;

function sampleUsual(): Map<string, RouteDraft> {
  const totals = new Map<string, RouteDraft>();
  const config = { routes: DEMO_ROUTES, errorRate: 0, random: Math.random, now: Date.now };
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
export function findDemoUsual({ source, target }: TopologyEdge): TrafficSummary | undefined {
  usual ??= sampleUsual();
  return usual.get(edgeKey(source, target));
}

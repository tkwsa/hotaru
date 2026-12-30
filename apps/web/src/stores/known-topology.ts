import type { Grouping } from "../model/grouping.ts";
import type { Topology } from "../model/topology.ts";
import { SEEN } from "./grouping.ts";

const EMPTY: Topology = { nodes: [], edges: [] };
let snapshot = EMPTY;

/** 供給元から受け取った、サービスの図 */
export function rememberTopology(topology: Topology): void {
  snapshot = topology;
}

/** グラフに出ているもの。スナップショットに、そのあと見つかった経路を足す */
export function knownTopology(grouping: Grouping): Topology {
  return SEEN[grouping].addTo(grouping === "service" ? snapshot : EMPTY);
}

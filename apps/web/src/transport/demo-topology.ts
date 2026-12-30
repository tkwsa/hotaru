// ルートはサーバーの -demo モードと共有する（apps/server/internal/demo がテストで突き合わせる）
import demoRoutes from "../../../../schemas/demo-routes.json";
import { addKinds, type NodeKinds, PEER_KINDS, type PeerKind } from "../model/node-kind.ts";
import type { Topology, TopologyEdge, TopologyNode } from "../model/topology.ts";

/** ダミー通信イベントを流すためのサービス間ルート。 */
export type DemoRoute = {
  source: string;
  target: string;
  targetKind?: PeerKind;
  protocol: string;
  operations: readonly string[];
};

/** 起動時点で分かっているサービス間ルート。 */
export const DEMO_INITIAL_ROUTES: readonly DemoRoute[] = demoRoutes.initialRoutes.map(toRoute);

/** 起動後の通信で初めて見つかるサービス間ルート。ノードの動的追加を見せるために使う。 */
export const DEMO_DISCOVERED_ROUTES: readonly DemoRoute[] =
  demoRoutes.discoveredRoutes.map(toRoute);

/** JSON の文字列は型が広いので、知っている種類に絞る */
function toRoute(route: Omit<DemoRoute, "targetKind"> & { targetKind?: string }): DemoRoute {
  const targetKind = PEER_KINDS.find(function isSame(kind) {
    return kind === route.targetKind;
  });
  return { ...route, targetKind };
}

export const DEMO_ROUTES: readonly DemoRoute[] = [
  ...DEMO_INITIAL_ROUTES,
  ...DEMO_DISCOVERED_ROUTES,
];

/** どこからも呼ばれないサービスから出る経路。リクエストの入口になる */
export function entryRoutes(routes: readonly DemoRoute[]): DemoRoute[] {
  const targets = new Set<string>();
  for (const route of routes) {
    targets.add(route.target);
  }
  return routes.filter(function startsOutside(route) {
    return !targets.has(route.source);
  });
}

export function topologyFromRoutes(routes: readonly DemoRoute[]): Topology {
  let kinds: NodeKinds = new Map();
  const edges: TopologyEdge[] = [];
  for (const { source, target, targetKind } of routes) {
    kinds = addKinds(kinds, { source, target, targetKind });
    edges.push({ source, target });
  }
  const nodes: TopologyNode[] = [];
  for (const [id, kind] of kinds) {
    nodes.push({ id, label: id, kind });
  }
  return { nodes, edges };
}

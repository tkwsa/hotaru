// ルートはサーバーの -demo モードと共有する（apps/server/internal/demo がテストで突き合わせる）
import demoRoutes from "../../../../schemas/demo-routes.json";
import type { Topology } from "../model/topology.ts";

/** ダミー通信イベントを流すためのサービス間ルート。 */
export type DemoRoute = {
  source: string;
  target: string;
  protocol: string;
  operations: readonly string[];
};

/** 起動時点で分かっているサービス間ルート。 */
export const DEMO_INITIAL_ROUTES: readonly DemoRoute[] = demoRoutes.initialRoutes;

/** 起動後の通信で初めて見つかるサービス間ルート。ノードの動的追加を見せるために使う。 */
export const DEMO_DISCOVERED_ROUTES: readonly DemoRoute[] = demoRoutes.discoveredRoutes;

export const DEMO_ROUTES: readonly DemoRoute[] = [
  ...DEMO_INITIAL_ROUTES,
  ...DEMO_DISCOVERED_ROUTES,
];

export function topologyFromRoutes(routes: readonly DemoRoute[]): Topology {
  const nodeIds = [...new Set(routes.flatMap((route) => [route.source, route.target]))];
  return {
    nodes: nodeIds.map((id) => ({ id, label: id })),
    edges: routes.map(({ source, target }) => ({ source, target })),
  };
}

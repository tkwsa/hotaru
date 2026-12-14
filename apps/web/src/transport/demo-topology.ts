import type { Topology } from "../model/topology.ts";

/** ダミー通信イベントを流すためのサービス間ルート。 */
export type DemoRoute = {
  source: string;
  target: string;
  protocol: string;
  operations: readonly string[];
};

export const DEMO_ROUTES: readonly DemoRoute[] = [
  {
    source: "web",
    target: "api-gateway",
    protocol: "http",
    operations: ["GET /api/users", "POST /api/orders"],
  },
  {
    source: "api-gateway",
    target: "user-service",
    protocol: "http",
    operations: ["GET /users", "GET /users/:id"],
  },
  {
    source: "api-gateway",
    target: "order-service",
    protocol: "http",
    operations: ["POST /orders", "GET /orders/:id"],
  },
  {
    source: "order-service",
    target: "payment-service",
    protocol: "grpc",
    operations: ["payment.v1.Charge"],
  },
  {
    source: "order-service",
    target: "inventory-service",
    protocol: "grpc",
    operations: ["inventory.v1.Reserve"],
  },
  {
    source: "user-service",
    target: "postgres",
    protocol: "postgresql",
    operations: ["SELECT users"],
  },
  {
    source: "order-service",
    target: "postgres",
    protocol: "postgresql",
    operations: ["INSERT orders"],
  },
  { source: "user-service", target: "redis", protocol: "redis", operations: ["GET session"] },
  { source: "inventory-service", target: "redis", protocol: "redis", operations: ["DECR stock"] },
];

export function topologyFromRoutes(routes: readonly DemoRoute[]): Topology {
  const nodeIds = [...new Set(routes.flatMap((route) => [route.source, route.target]))];
  return {
    nodes: nodeIds.map((id) => ({ id, label: id })),
    edges: routes.map(({ source, target }) => ({ source, target })),
  };
}

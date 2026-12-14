import type { CommunicationSource } from "../model/communication-source.ts";
import { DEMO_INITIAL_ROUTES, DEMO_ROUTES, topologyFromRoutes } from "./demo-topology.ts";
import { startDummyEventSource } from "./dummy-event-source.ts";
import { shareSubscription } from "./share-subscription.ts";

/**
 * サーバーなしでブラウザ内だけで動く供給元。
 * 初期トポロジーに無いサービスも流し、通信から見つかったサービスが追加される様子を見せる。
 */
export function createDemoSource(): CommunicationSource {
  const topology = topologyFromRoutes(DEMO_INITIAL_ROUTES);
  return {
    subscribeEvents: shareSubscription((listener) =>
      startDummyEventSource({ routes: DEMO_ROUTES }, listener),
    ),
    subscribeTopology: (listener) => {
      listener(topology);
      return () => {};
    },
    subscribeStatus: (listener) => {
      listener("demo");
      return () => {};
    },
  };
}

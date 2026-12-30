import type { CommunicationSource } from "../model/communication-source.ts";
import { reportOf } from "../model/traffic-report.ts";
import type { DemoTrouble } from "./demo-faults.ts";
import { DEMO_INITIAL_ROUTES, DEMO_ROUTES, topologyFromRoutes } from "./demo-topology.ts";
import { startDummyEventSource } from "./dummy-event-source.ts";
import { shareSubscription } from "./share-subscription.ts";

export type DemoSourceOptions = {
  /** 指定すると一定流量（件/秒）で流す。省略時はふつうのデモ */
  eventsPerSecond?: number;
  /** 今、不調なサービス。一定流量のときは使わない */
  trouble?: () => DemoTrouble | undefined;
};

/**
 * サーバーなしでブラウザ内だけで動く供給元。
 * 初期トポロジーに無いサービスも流し、通信から見つかったサービスが追加される様子を見せる。
 */
export function createDemoSource({
  eventsPerSecond,
  trouble,
}: DemoSourceOptions = {}): CommunicationSource {
  const topology = topologyFromRoutes(DEMO_INITIAL_ROUTES);
  const subscribeEvents = shareSubscription(function startDemo(listener) {
    if (eventsPerSecond !== undefined) {
      return startDummyEventSource({ routes: DEMO_ROUTES, eventsPerSecond }, listener);
    }
    return startDummyEventSource({ routes: DEMO_ROUTES, trouble }, listener);
  });
  return {
    subscribeEvents,
    subscribeTraffic(listener) {
      return subscribeEvents(function report(event) {
        listener(reportOf(event));
      });
    },
    subscribeTopology(listener) {
      listener(topology);
      return noop;
    },
    subscribeStatus(listener) {
      listener("demo");
      return noop;
    },
  };
}

function noop(): void {}

import type { CommunicationSource } from "../model/communication-source.ts";
import { reportOf } from "../model/traffic-report.ts";
import { faultyServiceAt } from "./demo-faults.ts";
import { DEMO_INITIAL_ROUTES, DEMO_ROUTES, topologyFromRoutes } from "./demo-topology.ts";
import { startDummyEventSource } from "./dummy-event-source.ts";
import { shareSubscription } from "./share-subscription.ts";

export type DemoSourceOptions = {
  /** 指定すると一定流量（件/秒）で流す。省略時はふつうのデモ */
  eventsPerSecond?: number;
};

/**
 * サーバーなしでブラウザ内だけで動く供給元。
 * 初期トポロジーに無いサービスも流し、通信から見つかったサービスが追加される様子を見せる。
 */
export function createDemoSource({ eventsPerSecond }: DemoSourceOptions = {}): CommunicationSource {
  const topology = topologyFromRoutes(DEMO_INITIAL_ROUTES);
  const subscribeEvents = shareSubscription(function startDemo(listener) {
    if (eventsPerSecond !== undefined) {
      return startDummyEventSource({ routes: DEMO_ROUTES, eventsPerSecond }, listener);
    }
    const startedAt = Date.now();
    function faultyService(): string | undefined {
      return faultyServiceAt(Date.now() - startedAt);
    }
    return startDummyEventSource({ routes: DEMO_ROUTES, faultyService }, listener);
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

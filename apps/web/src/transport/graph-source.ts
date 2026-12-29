import type { CommunicationEventListener } from "../model/communication-event.ts";
import { betweenHosts } from "../model/grouping.ts";
import type { SeenRoutes } from "../model/seen-routes.ts";
import type { Topology } from "../model/topology.ts";
import type { ViewSource } from "./view-source.ts";

/** グラフに流すもの */
export type GraphSource = Pick<
  ViewSource,
  "subscribeTopology" | "subscribeEvents" | "subscribeJumps"
>;

const EMPTY: Topology = { nodes: [], edges: [] };

/**
 * サービスどうしの通信をそのまま流す。
 * 供給元が購読の直後に渡すのは接続したときの図なので、そのあとに見つかった経路を足す。
 */
export function createServiceSource(view: ViewSource, seen: SeenRoutes): GraphSource {
  return {
    subscribeTopology(listener) {
      let isSubscribing = true;
      const unsubscribe = view.subscribeTopology(function passOn(topology) {
        listener(isSubscribing ? seen.addTo(topology) : topology);
      });
      isSubscribing = false;
      return unsubscribe;
    },
    subscribeEvents: view.subscribeEvents,
    subscribeJumps: view.subscribeJumps.bind(view),
  };
}

/** 見ている通信を、ホストどうしの通信に置き換えて流す */
export function createHostSource(view: ViewSource, seen: SeenRoutes): GraphSource {
  return {
    subscribeTopology(listener) {
      listener(seen.addTo(EMPTY));
      return function ignore() {};
    },
    subscribeEvents(listener: CommunicationEventListener) {
      return view.subscribeEvents(function passOn(event) {
        listener(betweenHosts(event));
      });
    },
    subscribeJumps: view.subscribeJumps.bind(view),
  };
}

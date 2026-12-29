import type { CommunicationEventListener } from "../model/communication-event.ts";
import { betweenHosts } from "../model/grouping.ts";
import type { Topology } from "../model/topology.ts";
import type { ViewSource } from "./view-source.ts";

/** グラフに流すもの */
export type GraphSource = Pick<
  ViewSource,
  "subscribeTopology" | "subscribeEvents" | "subscribeJumps"
>;

/** 見ている通信を、ホストどうしの通信に置き換えて流す */
export function createHostSource(view: ViewSource, readTopology: () => Topology): GraphSource {
  return {
    subscribeTopology(listener) {
      listener(readTopology());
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

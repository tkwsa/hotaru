import { create } from "zustand";
import type { CommunicationEvent } from "../model/communication-event.ts";
import { endsOf, type Grouping, UNKNOWN_HOST } from "../model/grouping.ts";
import { edgeKey, type Topology, type TopologyEdge, type TopologyNode } from "../model/topology.ts";

type GroupingState = {
  grouping: Grouping;
  setGrouping: (grouping: Grouping) => void;
  /** これまでに見たホストどうしの経路。切り替えた時点で、全体の図を出すために使う */
  hostEdges: ReadonlyMap<string, TopologyEdge>;
  /** ホストの名前が 1 つでも届いたか。届くまでは切り替えを出さない */
  hasHosts: boolean;
  record: (event: CommunicationEvent) => void;
};

export const useGrouping = create<GroupingState>()(function initGrouping(set, get) {
  return {
    grouping: "service",
    setGrouping(grouping) {
      set({ grouping });
    },
    hostEdges: new Map(),
    hasHosts: false,
    record(event) {
      const edge = endsOf(event, "host");
      const key = edgeKey(edge.source, edge.target);
      const { hostEdges, hasHosts } = get();
      if (hostEdges.has(key)) {
        return;
      }
      set({
        hostEdges: new Map(hostEdges).set(key, edge),
        hasHosts: hasHosts || edge.source !== UNKNOWN_HOST || edge.target !== UNKNOWN_HOST,
      });
    },
  };
});

export function selectGrouping(state: GroupingState): Grouping {
  return state.grouping;
}

export function selectHasHosts(state: GroupingState): boolean {
  return state.hasHosts;
}

/** 今までに見たホストの図 */
export function hostTopology(): Topology {
  const nodes = new Map<string, TopologyNode>();
  const edges: TopologyEdge[] = [];
  for (const edge of useGrouping.getState().hostEdges.values()) {
    for (const id of [edge.source, edge.target]) {
      nodes.set(id, { id, label: id });
    }
    // 同じホストの中の通信は線にしない
    if (edge.source !== edge.target) {
      edges.push(edge);
    }
  }
  return { nodes: [...nodes.values()], edges };
}

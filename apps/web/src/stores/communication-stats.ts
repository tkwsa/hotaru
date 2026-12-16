import { create } from "zustand";
import type { CommunicationEvent } from "../model/communication-event.ts";
import { type EdgeStats, recordEvent } from "../model/traffic-stats.ts";

type CommunicationStatsState = {
  edges: ReadonlyMap<string, EdgeStats>;
  record: (event: CommunicationEvent) => void;
};

export const useCommunicationStats = create<CommunicationStatsState>()(function initStats(set) {
  return {
    edges: new Map(),
    record(event) {
      set(function addEvent(state) {
        return { edges: recordEvent(state.edges, event) };
      });
    },
  };
});

export function selectEdges(state: CommunicationStatsState): ReadonlyMap<string, EdgeStats> {
  return state.edges;
}

export function selectRecord(state: CommunicationStatsState): (event: CommunicationEvent) => void {
  return state.record;
}

import { create } from "zustand";
import type { CommunicationEvent } from "../model/communication-event.ts";
import { type EdgeStats, recordEvent } from "../model/traffic-stats.ts";

type Edges = ReadonlyMap<string, EdgeStats>;

type CommunicationStatsState = {
  live: Edges;
  /** 過去を見ているあいだだけある。選んだ時刻から再生した通信の集計 */
  past: Edges | undefined;
  record: (event: CommunicationEvent) => void;
  recordPast: (events: readonly CommunicationEvent[]) => void;
  /** 過去を見始めるか、別の時刻に飛ぶ */
  showPast: () => void;
  showLive: () => void;
};

export const useCommunicationStats = create<CommunicationStatsState>()(function initStats(set) {
  return {
    live: new Map(),
    past: undefined,
    record(event) {
      set(function addEvent(state) {
        return { live: recordEvent(state.live, event) };
      });
    },
    recordPast(events) {
      set(function addEvents(state) {
        return state.past === undefined ? {} : { past: events.reduce(recordEvent, state.past) };
      });
    },
    showPast() {
      set({ past: new Map() });
    },
    showLive() {
      set({ past: undefined });
    },
  };
});

/** 見ているほう（今か過去）の集計 */
export function selectEdges(state: CommunicationStatsState): Edges {
  return state.past ?? state.live;
}

export function selectIsPast(state: CommunicationStatsState): boolean {
  return state.past !== undefined;
}

export function selectRecord(state: CommunicationStatsState): (event: CommunicationEvent) => void {
  return state.record;
}

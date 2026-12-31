import { create } from "zustand";
import type { CommunicationEvent } from "../model/communication-event.ts";
import { type RouteTraffic, trafficOf } from "../model/traffic-report.ts";
import { type EdgeStats, recordTraffic } from "../model/traffic-stats.ts";

type Edges = ReadonlyMap<string, EdgeStats>;

type CommunicationStatsState = {
  live: Edges;
  /** 過去を見ているあいだだけある。選んだ時刻から再生した通信の集計 */
  past: Edges | undefined;
  /** 見ている時刻を変えるたびに増える */
  jumps: number;
  record: (routes: readonly RouteTraffic[]) => void;
  recordPast: (events: readonly CommunicationEvent[]) => void;
  /** 過去を見始めるか、別の時刻に飛ぶ */
  showPast: () => void;
  showLive: () => void;
};

export const useCommunicationStats = create<CommunicationStatsState>()(function initStats(set) {
  return {
    live: new Map(),
    past: undefined,
    jumps: 0,
    record(routes) {
      set(function addRoutes(state) {
        return { live: recordTraffic(state.live, routes) };
      });
    },
    recordPast(events) {
      const routes = events.map(trafficOf);
      set(function addRoutes(state) {
        return state.past === undefined ? {} : { past: recordTraffic(state.past, routes) };
      });
    },
    showPast() {
      set(function jump({ jumps }) {
        return { past: new Map(), jumps: jumps + 1 };
      });
    },
    showLive() {
      set(function jump({ jumps }) {
        return { past: undefined, jumps: jumps + 1 };
      });
    },
  };
});

/** 見ているほう（今か過去）の集計 */
export function selectEdges(state: CommunicationStatsState): Edges {
  return state.past ?? state.live;
}

/** 過去を見ていなければ undefined */
export function selectPast(state: CommunicationStatsState): Edges | undefined {
  return state.past;
}

export function selectIsPast(state: CommunicationStatsState): boolean {
  return state.past !== undefined;
}

export function selectJumps(state: CommunicationStatsState): number {
  return state.jumps;
}

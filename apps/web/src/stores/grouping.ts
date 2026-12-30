import { create } from "zustand";
import type { CallEnds } from "../model/communication-event.ts";
import { endsOf, type Grouping, UNKNOWN_HOST } from "../model/grouping.ts";
import { SeenRoutes } from "../model/seen-routes.ts";
import { recordKinds } from "./node-kinds.ts";

type GroupingState = {
  grouping: Grouping;
  setGrouping: (grouping: Grouping) => void;
  /** ホストの名前が 1 つでも届いたか。届くまでは切り替えを出さない */
  hasHosts: boolean;
};

export const useGrouping = create<GroupingState>()(function initGrouping(set) {
  return {
    grouping: "service",
    setGrouping(grouping) {
      set({ grouping });
    },
    hasHosts: false,
  };
});

/** これまでに見た経路。まとめ方を切り替えた時点で、全体の図を出すために使う */
export const SEEN: Readonly<Record<Grouping, SeenRoutes>> = {
  service: new SeenRoutes(),
  host: new SeenRoutes(),
};

/** 今の通信も、過去から再生した通信も覚える */
export function recordRoutes(ends: CallEnds): void {
  recordKinds(ends);
  const hosts = endsOf(ends, "host");
  SEEN.service.include(ends);
  SEEN.host.include(hosts);
  const isKnown = hosts.source !== UNKNOWN_HOST || hosts.target !== UNKNOWN_HOST;
  if (isKnown && !useGrouping.getState().hasHosts) {
    useGrouping.setState({ hasHosts: true });
  }
}

/** サーバーが新しいスナップショットを送ってきたら、それまでに見つけたサービスの経路は忘れる */
export function forgetServiceRoutes(): void {
  SEEN.service.clear();
}

export function selectGrouping(state: GroupingState): Grouping {
  return state.grouping;
}

export function selectHasHosts(state: GroupingState): boolean {
  return state.hasHosts;
}

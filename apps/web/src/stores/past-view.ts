import type { CommunicationEvent } from "../model/communication-event.ts";
import type { ViewSource } from "../transport/view-source.ts";
import { useCommunicationStats } from "./communication-stats.ts";
import { recordRoutes } from "./grouping.ts";
import { TRACES } from "./traces.ts";

/** グラフ・集計・トレース一覧を、まとめて空の過去に切り替える。過去の別の時刻に飛ぶときも呼ぶ */
export function showPast(view: ViewSource): void {
  view.showPast();
  TRACES.showPast();
  useCommunicationStats.getState().showPast();
}

export function showLive(view: ViewSource): void {
  view.showLive();
  TRACES.showLive();
  useCommunicationStats.getState().showLive();
}

/** 再生した通信を、見ている過去に足す */
export function playPast(view: ViewSource, events: readonly CommunicationEvent[]): void {
  useCommunicationStats.getState().recordPast(events);
  for (const event of events) {
    TRACES.recordPast(event);
    recordRoutes(event);
    view.publishPast(event);
  }
}

import { create } from "zustand";
import type { RouteTraffic } from "../model/traffic-report.ts";
import { type RecentTraffic, TrafficWindow } from "../model/traffic-window.ts";

const REFRESH_INTERVAL_MS = 1000;
const LIVE_WINDOW = new TrafficWindow();

type RecentTrafficState = {
  /** 今の通信の直近の集計。まだ届いていないか、接続が切れていれば undefined */
  recent: RecentTraffic | undefined;
};

/** 全体の表示と詳細で数字がずれないよう、1 秒ごとに読んだ同じ値を両方が参照する */
export const useRecentTraffic = create<RecentTrafficState>()(function initRecentTraffic() {
  return { recent: undefined };
});

export function recordRecent(routes: readonly RouteTraffic[]): void {
  LIVE_WINDOW.add(routes, performance.now());
}

/** 接続が切れたら忘れる。届かなかった通信を、無かったことにして数えないため */
export function forgetRecent(): void {
  LIVE_WINDOW.clear();
  refresh();
}

function refresh(): void {
  useRecentTraffic.setState({ recent: LIVE_WINDOW.read(performance.now()) });
}

/** 通信が止まっても古い分が消えていくよう、時間で読み直す。戻り値の関数で止める */
export function startRefreshing(): () => void {
  const timer = setInterval(refresh, REFRESH_INTERVAL_MS);
  return function stopRefreshing() {
    clearInterval(timer);
  };
}

export function selectRecent(state: RecentTrafficState): RecentTraffic | undefined {
  return state.recent;
}

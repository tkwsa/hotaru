import type { GraphFilter } from "../model/graph-filter.ts";

export type FilterMessages = {
  label: string;
  options: Record<GraphFilter["kind"], string>;
  /** 周辺を選べないときの説明 */
  pickFirst: string;
  around: (center: string) => string;
  /** 残りは消えたのではなく、暗くなっている */
  shown: (shown: number, total: number) => string;
  /** トレースを開いているあいだは、絞り込みを効かせない */
  paused: string;
  /** 直近の集計がまだ無い */
  waiting: string;
  clear: string;
};

export const EN_FILTER: FilterMessages = {
  label: "Filter the graph",
  options: { all: "All", failing: "Failing", nearby: "Nearby" },
  pickFirst: "Select a node first",
  around(center) {
    return `Around ${center}:`;
  },
  shown(shown, total) {
    return `${shown.toLocaleString("en")} of ${total.toLocaleString("en")} shown, the rest dimmed`;
  },
  paused: "Paused while a trace is open",
  waiting: "Waiting for calls…",
  clear: "Clear",
};

export const JA_FILTER: FilterMessages = {
  label: "グラフの絞り込み",
  options: { all: "すべて", failing: "失敗あり", nearby: "周辺" },
  pickFirst: "先にノードを選ぶ",
  around(center) {
    return `${center} の周辺:`;
  },
  shown(shown, total) {
    return `${total.toLocaleString("ja")} 個中 ${shown.toLocaleString("ja")} 個を表示、残りは暗く`;
  },
  paused: "トレースを開いているあいだは休止中",
  waiting: "通信を待っている…",
  clear: "解除",
};

/** 直近 10 分の移り変わりの文言 */
export type TrendMessages = {
  title: string;
  count: string;
  errorRate: string;
  highest: (value: string) => string;
  start: string;
  now: string;
  /** 件数が足りず、p95 を出せない区間があるとき */
  lacksP95: string;
};

export const EN_TRENDS: TrendMessages = {
  title: "Last 10 minutes, every 30 s",
  count: "Calls",
  errorRate: "Error rate",
  highest(value) {
    return `max ${value}`;
  },
  start: "10 min ago",
  now: "now",
  lacksP95: "p95 needs 20 calls in 30 s.",
};

export const JA_TRENDS: TrendMessages = {
  title: "直近 10 分（30 秒ごと）",
  count: "件数",
  errorRate: "エラー率",
  highest(value) {
    return `最大 ${value}`;
  },
  start: "10 分前",
  now: "今",
  lacksP95: "p95 は、30 秒に 20 件以上あった区間だけ出る。",
};

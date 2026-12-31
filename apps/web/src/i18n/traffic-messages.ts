/** 通信の集計の文言。どの期間の数字かを必ず添える */
export type TrafficMessages = {
  count: string;
  errors: string;
  errorRate: string;
  averageLatency: string;
  percentile: (percent: number) => string;
  /** 分位数を出すには件数が足りない */
  tooFew: string;
  maxLatency: string;
  recent: (seconds: number) => string;
  sinceOpened: string;
  /** 接続が切れていた時間があるとき、sinceOpened に何が入っていないか */
  missed: (seconds: number) => string;
  /** 過去を見ているときの集計。選んだ時刻から今までに再生した分 */
  played: string;
  /** 期間の後ろに続ける、全体の状況 */
  overview: (errors: number, calls: number) => string;
  noCalls: string;
  perSecond: (rate: number) => string;
};

/** 少ないときに 0 と出さないよう、10 未満は小数も出す */
function formatRate(rate: number, locale: string): string {
  const digits = rate < 10 ? 1 : 0;
  return rate.toLocaleString(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/** 桁の大きい秒数は読めないので、2 分からは分、2 時間からは時間で出す */
function formatDuration(seconds: number, locale: string): string {
  const [value, unit] =
    seconds < 120
      ? [seconds, "second"]
      : seconds < 7200
        ? [seconds / 60, "minute"]
        : [seconds / 3600, "hour"];
  return Math.round(value).toLocaleString(locale, { style: "unit", unit, unitDisplay: "long" });
}

export const EN_TRAFFIC: TrafficMessages = {
  count: "Calls",
  errors: "Errors",
  errorRate: "Error rate",
  averageLatency: "Avg latency",
  percentile(percent) {
    return `p${percent} latency`;
  },
  tooFew: "too few calls",
  maxLatency: "Max latency",
  recent(seconds) {
    return `Last ${seconds} s`;
  },
  sinceOpened: "Since opened",
  missed(seconds) {
    return `"Since opened" misses the calls of ${formatDuration(seconds, "en")} without a connection.`;
  },
  played: "Played so far",
  overview(errors, calls) {
    const percent = ((errors / calls) * 100).toFixed(1);
    return `${errors.toLocaleString("en")} of ${calls.toLocaleString("en")} failed (${percent}%)`;
  },
  noCalls: "no calls",
  perSecond(rate) {
    return `${formatRate(rate, "en")}/s`;
  },
};

export const JA_TRAFFIC: TrafficMessages = {
  count: "件数",
  errors: "失敗",
  errorRate: "エラー率",
  averageLatency: "平均レイテンシ",
  percentile(percent) {
    return `p${percent} レイテンシ`;
  },
  tooFew: "件数不足",
  maxLatency: "最大レイテンシ",
  recent(seconds) {
    return `直近 ${seconds} 秒`;
  },
  sinceOpened: "開いてから",
  missed(seconds) {
    return `接続が切れていた ${formatDuration(seconds, "ja")}の通信は、「開いてから」に入っていない。`;
  },
  played: "再生した分",
  overview(errors, calls) {
    const percent = ((errors / calls) * 100).toFixed(1);
    return `${calls.toLocaleString("ja")} 件中 ${errors.toLocaleString("ja")} 件が失敗（${percent}%）`;
  },
  noCalls: "通信なし",
  perSecond(rate) {
    return `${formatRate(rate, "ja")} 件/秒`;
  },
};

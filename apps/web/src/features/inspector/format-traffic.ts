import { percentileOf } from "../../model/durations.ts";
import type { TrafficSummary } from "../../model/traffic-summary.ts";

/** 割合や平均は、通信が無ければ 0 ではなく「無い」と出す */
const NONE = "–";

export function formatErrorRate({ count, errorCount }: TrafficSummary): string {
  return count === 0 ? NONE : `${((errorCount / count) * 100).toFixed(1)}%`;
}

export function formatAverage({ count, totalDurationMs }: TrafficSummary): string {
  return count === 0 ? NONE : `${(totalDurationMs / count).toFixed(1)} ms`;
}

export function formatMax({ count, maxDurationMs }: TrafficSummary): string {
  return count === 0 ? NONE : `${maxDurationMs.toFixed(0)} ms`;
}

/** その分位より遅い通信が 1 件は入る件数に満たなければ、最大値と変わらないので tooFew を出す */
export function formatPercentile(summary: TrafficSummary, percent: number, tooFew: string): string {
  const { count, maxDurationMs, durations } = summary;
  const percentile = percentileOf(durations, percent);
  if (percentile === undefined) {
    return NONE;
  }
  if (percent > 50 && count * (100 - percent) < 100) {
    return tooFew;
  }
  // 区切りの中ほどの値なので、実際の最大を超えることがある
  const ms = Math.min(percentile, maxDurationMs);
  return `~${ms.toFixed(ms < 10 ? 1 : 0)} ms`;
}

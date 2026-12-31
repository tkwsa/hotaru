import { percentileOf } from "./durations.ts";
import type { TrafficSummary } from "./traffic-summary.ts";

/** 分位数。それより遅い通信が 1 件は入る件数に満たなければ、最大値と変わらないので undefined */
export function latencyOf(summary: TrafficSummary, percent: number): number | undefined {
  const { count, maxDurationMs, durations } = summary;
  if (percent > 50 && count * (100 - percent) < 100) {
    return undefined;
  }
  const percentile = percentileOf(durations, percent);
  // 区切りの中ほどの値なので、実際の最大を超えることがある
  return percentile && Math.min(percentile, maxDurationMs);
}

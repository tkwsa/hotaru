import { latencyOf } from "../../model/latency.ts";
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

export function formatPercentile(summary: TrafficSummary, percent: number, tooFew: string): string {
  const latency = latencyOf(summary, percent);
  if (summary.count === 0) {
    return NONE;
  }
  return latency === undefined ? tooFew : formatLatency(latency);
}

/** 区切りごとに数えた値なので、おおよそと分かるように出す */
export function formatLatency(ms: number): string {
  return `~${ms.toFixed(ms < 10 ? 1 : 0)} ms`;
}

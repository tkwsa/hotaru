/** 件数・失敗・所要時間の集計 */
export type TrafficSummary = {
  count: number;
  errorCount: number;
  totalDurationMs: number;
  maxDurationMs: number;
};

export const EMPTY_SUMMARY: TrafficSummary = {
  count: 0,
  errorCount: 0,
  totalDurationMs: 0,
  maxDurationMs: 0,
};

export function addTraffic(summary: TrafficSummary, other: TrafficSummary): TrafficSummary {
  return {
    count: summary.count + other.count,
    errorCount: summary.errorCount + other.errorCount,
    totalDurationMs: summary.totalDurationMs + other.totalDurationMs,
    maxDurationMs: Math.max(summary.maxDurationMs, other.maxDurationMs),
  };
}

import { addDurations, type DurationCounts } from "./durations.ts";

/** 件数・失敗・所要時間の集計 */
export type TrafficSummary = {
  count: number;
  errorCount: number;
  totalDurationMs: number;
  maxDurationMs: number;
  durations: DurationCounts;
};

export const EMPTY_SUMMARY: TrafficSummary = {
  count: 0,
  errorCount: 0,
  totalDurationMs: 0,
  maxDurationMs: 0,
  durations: new Map(),
};

/** 足し込んでいる途中の集計。足すたびに durations を写すと、経路の多いときに画面が引っかかる */
export type SummaryDraft = TrafficSummary & { durations: Map<number, number> };

export function draftSummary(summary: TrafficSummary = EMPTY_SUMMARY): SummaryDraft {
  const { count, errorCount, totalDurationMs, maxDurationMs, durations } = summary;
  return { count, errorCount, totalDurationMs, maxDurationMs, durations: new Map(durations) };
}

export function addTraffic(draft: SummaryDraft, other: TrafficSummary): void {
  draft.count += other.count;
  draft.errorCount += other.errorCount;
  draft.totalDurationMs += other.totalDurationMs;
  draft.maxDurationMs = Math.max(draft.maxDurationMs, other.maxDurationMs);
  addDurations(draft.durations, other.durations);
}

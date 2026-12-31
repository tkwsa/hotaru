import type { Timeline } from "./history.ts";

/** 見積もるのに要る記録の長さと件数。短いうちは、流れ始めの偏りで大きく外れる */
const MIN_SPAN_MS = 60_000;
const MIN_COUNT = 100;

/** 記録を始めてからの平均の量が続くとき、履歴に残る期間（ミリ秒）。まだ見積もれなければ undefined */
export function estimateRetention(timeline: Timeline): number | undefined {
  const { recordedFrom, to, count, capacity } = timeline;
  const spanMs = to - recordedFrom;
  if (spanMs < MIN_SPAN_MS || count < Math.min(MIN_COUNT, capacity) || count === 0) {
    return undefined;
  }
  return (spanMs * capacity) / count;
}

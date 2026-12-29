import { memo } from "react";
import type { Timeline } from "../../model/history.ts";

/** 失敗が 1 件だけでも見えるように、棒の最低の高さを帯の高さに対する割合で決める */
const MIN_BAR = 0.08;

/** 棒を下端から描くパス。1 区間の幅を 1、帯の高さを 1 とする */
function barsPath(values: readonly number[], max: number): string {
  let path = "";
  for (const [index, value] of values.entries()) {
    if (value > 0) {
      const height = Math.max(value / max, MIN_BAR);
      path += `M${index + 0.1} 1v${-height}h0.8v${height}z`;
    }
  }
  return path;
}

function countOf(bucket: Timeline["buckets"][number]): number {
  return bucket.count;
}
function errorsOf(bucket: Timeline["buckets"][number]): number {
  return bucket.errors;
}

/** 区間ごとの通信数。失敗は、その内数として下端から赤で重ねる */
export const TimelineChart = memo(function TimelineChart({ timeline }: { timeline: Timeline }) {
  const counts = timeline.buckets.map(countOf);
  const max = Math.max(1, ...counts);
  return (
    <svg
      className="time-chart"
      viewBox={`0 0 ${counts.length} 1`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path className="time-chart-calls" d={barsPath(counts, max)} />
      <path className="time-chart-errors" d={barsPath(timeline.buckets.map(errorsOf), max)} />
    </svg>
  );
});

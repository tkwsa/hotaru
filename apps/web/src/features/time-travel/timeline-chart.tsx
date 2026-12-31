import { memo } from "react";
import type { Timeline } from "../../model/history.ts";
import { barsPath } from "../charts/bars-path.ts";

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

import type { CommunicationEvent } from "./communication-event.ts";
import { endsOf, type Grouping } from "./grouping.ts";
import { edgeKey } from "./topology.ts";
import { MAX_OMITTED_CALLS, type Trace } from "./trace.ts";

/** ある時点のトレースを、表示用に開始順へ並べたもの */
export type TraceTimeline = {
  id: string;
  /** 開始順。同時に始まったものは、呼び出し元が先に来るよう長い順 */
  events: readonly CommunicationEvent[];
  startedAt: number;
  durationMs: number;
  /** 省略した通信も含む件数 */
  callCount: number;
  errorCount: number;
  omittedCount: number;
  /** 件数が数えられる上限に達した。実際はもっと多いかもしれない */
  isCountCapped: boolean;
};

function compareStart(a: CommunicationEvent, b: CommunicationEvent): number {
  return a.startedAt - b.startedAt || b.durationMs - a.durationMs;
}

export function buildTimeline(trace: Trace): TraceTimeline {
  const events = trace.events.toSorted(compareStart);
  const startedAt = events[0]?.startedAt ?? 0;
  let endedAt = startedAt;
  for (const event of events) {
    endedAt = Math.max(endedAt, event.startedAt + event.durationMs);
  }
  return {
    id: trace.id,
    events,
    startedAt,
    durationMs: endedAt - startedAt,
    callCount: events.length + trace.omitted.size,
    errorCount: trace.errorCount,
    omittedCount: trace.omitted.size,
    isCountCapped: trace.omitted.size >= MAX_OMITTED_CALLS,
  };
}

/** トレースが通った経路（キーは edgeKey） */
export function edgesOf(timeline: TraceTimeline, grouping: Grouping): ReadonlySet<string> {
  const edges = new Set<string>();
  for (const event of timeline.events) {
    const { source, target } = endsOf(event, grouping);
    edges.add(edgeKey(source, target));
  }
  return edges;
}

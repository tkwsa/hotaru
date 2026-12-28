import { useCallback, useMemo, useState } from "react";
import type { CommunicationEvent } from "../../model/communication-event.ts";
import type { Highlight, Selection } from "../../model/selection.ts";
import { edgeKey } from "../../model/topology.ts";
import { buildTimeline, type Trace, type TraceTimeline } from "../../model/trace.ts";
import { TRACES } from "../../stores/traces.ts";
import { usePolled } from "../traces/use-polled.ts";

export type Inspector = {
  selection: Selection | undefined;
  timeline: TraceTimeline | undefined;
  /** 開いているトレースの中で選んだ通信 */
  focusedCall: CommunicationEvent | undefined;
  highlight: Highlight | undefined;
  select: (selection: Selection | undefined) => void;
  openTrace: (trace: Trace | undefined) => void;
  focusCall: (event: CommunicationEvent | undefined) => void;
};

/** 右のパネルで見ているもの（サービス・経路 → トレース → 通信）と、それに合わせたグラフの強調を持つ */
export function useInspector(): Inspector {
  const [selection, setSelection] = useState<Selection>();
  const [trace, setTrace] = useState<Trace>();
  const [focusedCall, focusCall] = useState<CommunicationEvent>();
  // 開いた後に届いた通信も出す
  const readTimeline = useCallback(
    function readTimeline() {
      return trace === undefined ? undefined : buildTimeline(trace);
    },
    [trace],
  );
  const timeline = usePolled(readTimeline);
  const highlight = useMemo(
    function chooseHighlight(): Highlight | undefined {
      if (focusedCall !== undefined) {
        return { kind: "edge", source: focusedCall.source, target: focusedCall.target };
      }
      return timeline === undefined ? selection : { kind: "trace", edges: edgesOf(timeline) };
    },
    [selection, timeline, focusedCall],
  );

  function openTrace(next: Trace | undefined): void {
    TRACES.pin(next);
    setTrace(next);
    focusCall(undefined);
  }
  function select(next: Selection | undefined): void {
    setSelection(next);
    openTrace(undefined);
  }

  return { selection, timeline, focusedCall, highlight, select, openTrace, focusCall };
}

function edgesOf(timeline: TraceTimeline): ReadonlySet<string> {
  const edges = new Set<string>();
  for (const { source, target } of timeline.events) {
    edges.add(edgeKey(source, target));
  }
  return edges;
}

import { useCallback, useMemo, useState } from "react";
import type { CommunicationEvent } from "../../model/communication-event.ts";
import { endsOf, type Grouping, highlightCall, highlightOf } from "../../model/grouping.ts";
import type { FindTraceEvents } from "../../model/history.ts";
import type { Highlight, Selection } from "../../model/selection.ts";
import { edgeKey } from "../../model/topology.ts";
import type { Trace } from "../../model/trace.ts";
import { buildTimeline, type TraceTimeline } from "../../model/trace-timeline.ts";
import { TRACES } from "../../stores/traces.ts";
import { type BackfillStatus, useBackfill } from "../traces/use-backfill.ts";
import { usePolled } from "../traces/use-polled.ts";
import { type ReplayControl, useReplay } from "../traces/use-replay.ts";

export type Inspector = {
  selection: Selection | undefined;
  timeline: TraceTimeline | undefined;
  /** 開いているトレースを履歴で補えたか */
  backfill: BackfillStatus;
  replayControl: ReplayControl;
  /** 開いているトレースの中で選んだ通信 */
  focusedCall: CommunicationEvent | undefined;
  /** 開いていたトレースから一覧に戻ったところ */
  hasReturned: boolean;
  highlight: Highlight | undefined;
  select: (selection: Selection | undefined) => void;
  openTrace: (trace: Trace | undefined) => void;
  focusCall: (event: CommunicationEvent | undefined) => void;
};

/** 右のパネルで見ているもの（サービス・経路 → トレース → 通信）と、それに合わせたグラフの強調を持つ */
export function useInspector(grouping: Grouping, findInHistory: FindTraceEvents): Inspector {
  const [selection, setSelection] = useState<Selection>();
  const [trace, setTrace] = useState<Trace>();
  const [hasReturned, setHasReturned] = useState(false);
  const [focusedCall, focusCall] = useState<CommunicationEvent>();
  const backfill = useBackfill(findInHistory, trace);
  const replayControl = useReplay();
  const { replay, stop } = replayControl;
  // 開いた後に届いた通信も出す
  const readTimeline = useCallback(
    function readTimeline() {
      return trace === undefined ? undefined : buildTimeline(trace);
    },
    [trace],
  );
  const polled = usePolled(readTimeline);
  // 値は描画のあとに読み直すので、閉じた直後に前のトレースを出さないようにする
  // 再生中は横棒の縮尺が変わらないよう、再生を始めたときのものを出し続ける
  const timeline = trace === undefined ? undefined : (replay?.timeline ?? polled);
  const highlight = useMemo(
    function chooseHighlight(): Highlight | undefined {
      if (focusedCall !== undefined) {
        return highlightCall(grouping, focusedCall);
      }
      if (timeline !== undefined) {
        return { kind: "trace", edges: edgesOf(timeline, grouping) };
      }
      return highlightOf(grouping, selection);
    },
    [selection, timeline, focusedCall, grouping],
  );

  function openTrace(next: Trace | undefined): void {
    TRACES.pin(next);
    stop();
    setHasReturned(next === undefined);
    setTrace(next);
    focusCall(undefined);
  }
  function select(next: Selection | undefined): void {
    setSelection(next);
    openTrace(undefined);
    setHasReturned(false);
  }

  return {
    selection,
    timeline,
    backfill,
    replayControl,
    focusedCall,
    hasReturned,
    highlight,
    select,
    openTrace,
    focusCall,
  };
}

function edgesOf(timeline: TraceTimeline, grouping: Grouping): ReadonlySet<string> {
  const edges = new Set<string>();
  for (const event of timeline.events) {
    const { source, target } = endsOf(event, grouping);
    edges.add(edgeKey(source, target));
  }
  return edges;
}

import { useCallback, useState } from "react";
import { countOwnErrors } from "../../model/own-errors.ts";
import type { Selection } from "../../model/selection.ts";
import type { Trace } from "../../model/trace.ts";
import type { TraceSummary } from "../../model/trace-summary.ts";
import { buildTimeline } from "../../model/trace-timeline.ts";
import { useMessages } from "../../stores/locale.ts";
import { TRACES } from "../../stores/traces.ts";
import { TraceRows } from "./trace-rows.tsx";
import { usePolled } from "./use-polled.ts";

const LIST_LIMIT = 10;

type BufferedTracesProps = {
  selection: Selection;
  errorsOnly: boolean;
  periodMs: number | undefined;
  onOpen: (trace: Trace) => void;
};

/** ブラウザに届いた通信から作る一覧。過去を再生しているあいだと、サーバーが履歴を残さないときに使う */
export function BufferedTraces({ selection, errorsOnly, periodMs, onOpen }: BufferedTracesProps) {
  const t = useMessages();
  const [isHeld, setIsHeld] = useState(false);
  const read = useCallback(
    function findTraces() {
      const from = periodMs === undefined ? 0 : Date.now() - periodMs;
      return TRACES.find({ selection, errorsOnly, from, limit: LIST_LIMIT });
    },
    [selection, errorsOnly, periodMs],
  );
  const traces = usePolled(read, isHeld);

  function summarize(trace: Trace): TraceSummary {
    const timeline = buildTimeline(trace);
    const { id, events, startedAt, durationMs, callCount, errorCount } = timeline;
    const operation = events[0]?.operation ?? "";
    const ownErrorCount = countOwnErrors(selection, timeline);
    return { id, operation, startedAt, durationMs, callCount, errorCount, ownErrorCount };
  }

  function openListed(id: string): void {
    const listed = traces.find(function hasId(trace) {
      return trace.id === id;
    });
    if (listed !== undefined) {
      onOpen(listed);
    }
  }

  if (traces.length === 0) {
    return <p className="detail-empty">{t.traces.empty}</p>;
  }
  return (
    <TraceRows
      traces={traces.map(summarize)}
      selection={selection}
      onOpen={openListed}
      onHold={setIsHeld}
    />
  );
}

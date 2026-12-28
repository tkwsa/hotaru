import { useCallback, useState } from "react";
import type { Selection } from "../../model/selection.ts";
import { buildTimeline, type Trace } from "../../model/trace.ts";
import { selectLocale, useLocale, useMessages } from "../../stores/locale.ts";
import { TRACES } from "../../stores/traces.ts";
import { formatDuration } from "./format-duration.ts";
import { usePolled } from "./use-polled.ts";

const LIST_LIMIT = 10;

type TraceListProps = {
  selection: Selection;
  onOpen: (trace: Trace) => void;
};

/** 選択したサービスか経路を通った、最近のトレースの一覧 */
export function TraceList({ selection, onOpen }: TraceListProps) {
  const t = useMessages();
  const [errorsOnly, setErrorsOnly] = useState(false);
  // 押そうとした行が入れ替わらないよう、ポインターかフォーカスがあるあいだは更新を止める
  const [paused, setPaused] = useState(false);
  const read = useCallback(
    function findTraces() {
      return TRACES.find({ selection, errorsOnly, limit: LIST_LIMIT });
    },
    [selection, errorsOnly],
  );
  const traces = usePolled(read, paused);

  function pause(): void {
    setPaused(true);
  }
  function resume(): void {
    setPaused(false);
  }

  return (
    <section>
      <div className="trace-list-header">
        <h3>{t.traces.recent}</h3>
        <label>
          <input
            type="checkbox"
            checked={errorsOnly}
            onChange={function toggleErrorsOnly(event) {
              setErrorsOnly(event.target.checked);
            }}
          />
          {t.traces.errorsOnly}
        </label>
      </div>
      {traces.length === 0 ? (
        <p className="detail-empty">{t.traces.empty}</p>
      ) : (
        <ul
          className="trace-list"
          onPointerEnter={pause}
          onPointerLeave={resume}
          onFocus={pause}
          onBlur={resume}
        >
          {traces.map(function renderTrace(trace) {
            return (
              <li key={trace.id}>
                <TraceRow trace={trace} onOpen={onOpen} />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function TraceRow({ trace, onOpen }: { trace: Trace; onOpen: (trace: Trace) => void }) {
  const t = useMessages();
  const locale = useLocale(selectLocale);
  const { events, startedAt, durationMs, errorCount } = buildTimeline(trace);
  return (
    <button type="button" className="trace-row" onClick={onOpen.bind(undefined, trace)}>
      <span className="trace-row-title">{events[0]?.operation}</span>
      <span>{formatDuration(durationMs)}</span>
      <span className="trace-row-note">
        {new Date(startedAt).toLocaleTimeString(locale)} / {t.traces.callCount(events.length)}
      </span>
      {errorCount > 0 && <span className="detail-error">{t.detail.errorCount(errorCount)}</span>}
    </button>
  );
}

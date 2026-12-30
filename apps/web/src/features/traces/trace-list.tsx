import { useCallback, useState } from "react";
import type { Selection } from "../../model/selection.ts";
import type { Trace } from "../../model/trace.ts";
import { buildTimeline } from "../../model/trace-timeline.ts";
import { selectLocale, useLocale, useMessages } from "../../stores/locale.ts";
import { TRACES } from "../../stores/traces.ts";
import { formatDuration } from "./format-duration.ts";
import { useFocusOnMount } from "./use-focus-on-mount.ts";
import { usePolled } from "./use-polled.ts";

const LIST_LIMIT = 10;

type TraceListProps = {
  selection: Selection;
  onOpen: (trace: Trace) => void;
  /** トレースから戻ってきたとき true。消えた「戻る」の代わりに見出しへフォーカスを移す */
  focusOnMount: boolean;
};

/** 選択したサービスか経路を通った、最近のトレースの一覧 */
export function TraceList({ selection, onOpen, focusOnMount }: TraceListProps) {
  const t = useMessages();
  const [errorsOnly, setErrorsOnly] = useState(false);
  // 押そうとした行が入れ替わらないよう、ポインターかフォーカスがあるあいだは更新を止める
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const headingRef = useFocusOnMount<HTMLHeadingElement>(focusOnMount);
  const read = useCallback(
    function findTraces() {
      return TRACES.find({ selection, errorsOnly, limit: LIST_LIMIT });
    },
    [selection, errorsOnly],
  );
  const traces = usePolled(read, hovered || focused);

  return (
    <section>
      <div className="trace-list-header">
        <h3 ref={headingRef} tabIndex={-1}>
          {t.traces.recent}
        </h3>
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
          onPointerEnter={setHovered.bind(undefined, true)}
          onPointerLeave={setHovered.bind(undefined, false)}
          onFocus={setFocused.bind(undefined, true)}
          onBlur={function leaveList(event) {
            // 行から行への移動でも発火する
            setFocused(event.currentTarget.contains(event.relatedTarget));
          }}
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
  const { events, startedAt, durationMs, callCount, errorCount } = buildTimeline(trace);
  return (
    <button type="button" className="trace-row" onClick={onOpen.bind(undefined, trace)}>
      <span className="trace-row-title">{events[0]?.operation}</span>
      <span>{formatDuration(durationMs)}</span>
      <span className="trace-row-note">
        {new Date(startedAt).toLocaleTimeString(locale)} / {t.traces.callCount(callCount)}
      </span>
      {errorCount > 0 && <span className="detail-error">{t.detail.errorCount(errorCount)}</span>}
    </button>
  );
}

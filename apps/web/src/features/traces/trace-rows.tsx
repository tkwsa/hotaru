import { useEffect, useState } from "react";
import type { Selection } from "../../model/selection.ts";
import type { TraceSummary } from "../../model/trace-summary.ts";
import { selectLocale, useLocale, useMessages } from "../../stores/locale.ts";
import { formatClock } from "../time-travel/format-clock.ts";
import { formatDuration } from "./format-duration.ts";

type TraceRowsProps = {
  traces: readonly TraceSummary[];
  selection: Selection;
  onOpen: (id: string) => void;
  /** 押そうとした行が入れ替わらないよう、ポインターかフォーカスがあるあいだは更新を止める。固定した関数を渡す */
  onHold: (isHeld: boolean) => void;
};

export function TraceRows({ traces, selection, onOpen, onHold }: TraceRowsProps) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  const isHeld = hovered || focused;
  useEffect(
    function reportHold() {
      onHold(isHeld);
      // 一覧ごと消えると、ポインターが離れたことは届かない
      return function release() {
        onHold(false);
      };
    },
    [isHeld, onHold],
  );

  return (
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
            <TraceRow trace={trace} selection={selection} onOpen={onOpen} />
          </li>
        );
      })}
    </ul>
  );
}

type TraceRowProps = Pick<TraceRowsProps, "selection" | "onOpen"> & { trace: TraceSummary };

function TraceRow({ trace, selection, onOpen }: TraceRowProps) {
  const t = useMessages();
  const locale = useLocale(selectLocale);
  const { id, operation, startedAt, durationMs, callCount, errorCount, ownErrorCount } = trace;
  return (
    <button type="button" className="trace-row" onClick={onOpen.bind(undefined, id)}>
      <span className="trace-row-title">{operation || id}</span>
      <span>{formatDuration(durationMs)}</span>
      <span className="trace-row-note">
        {formatClock(startedAt, Date.now() - startedAt, locale)} / {t.traces.callCount(callCount)}
      </span>
      {errorCount > 0 && (
        <span className="trace-row-errors">
          {t.traces.list.errorCount(errorCount)}
          {ownErrorCount !== undefined &&
            ` / ${t.traces.list.ownErrorCount(selection.kind, ownErrorCount)}`}
        </span>
      )}
    </button>
  );
}

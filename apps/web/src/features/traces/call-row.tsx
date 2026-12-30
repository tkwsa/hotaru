import type { CommunicationEvent } from "../../model/communication-event.ts";
import type { TraceTimeline } from "../../model/trace-timeline.ts";
import { useMessages } from "../../stores/locale.ts";
import { formatDuration } from "./format-duration.ts";

/** 短い通信も見えるように、棒の幅はこれより細くしない */
const MIN_BAR_PERCENT = 1;
const INDENT_PX = 12;
/** これより深い呼び出しは同じ字下げにして、名前の幅を残す */
const MAX_INDENT_DEPTH = 8;

type CallRowProps = {
  event: CommunicationEvent;
  /** 呼び出しの深さ。横棒は時刻に合わせるので、字下げするのは文字だけ */
  depth: number;
  timeline: TraceTimeline;
  isFocused: boolean;
  onToggle: () => void;
};

/** トレースの中の通信 1 件。トレース全体に対する開始と長さを横棒で示す */
export function CallRow({ event, depth, timeline, isFocused, onToggle }: CallRowProps) {
  const t = useMessages();
  const indent = { paddingLeft: Math.min(depth, MAX_INDENT_DEPTH) * INDENT_PX };
  const isError = event.status === "error";
  const totalMs = Math.max(timeline.durationMs, 1);
  const width = Math.max((event.durationMs / totalMs) * 100, MIN_BAR_PERCENT);
  const left = Math.min(((event.startedAt - timeline.startedAt) / totalMs) * 100, 100 - width);
  return (
    <button type="button" className="trace-call" aria-pressed={isFocused} onClick={onToggle}>
      <span className="trace-call-route" style={indent}>
        {event.source} → {event.target}
      </span>
      <span className={isError ? "detail-error" : undefined}>
        {isError && `${t.traces.failed} / `}
        {formatDuration(event.durationMs)}
      </span>
      <span className="trace-call-operation" style={indent}>
        {event.operation}
      </span>
      <span className="trace-track">
        <span
          className={`trace-bar trace-bar-${event.status}`}
          style={{ left: `${left}%`, width: `${width}%` }}
        />
      </span>
    </button>
  );
}

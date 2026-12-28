import type { CommunicationEvent } from "../../model/communication-event.ts";
import type { TraceTimeline } from "../../model/trace.ts";
import { useMessages } from "../../stores/locale.ts";
import { formatDuration } from "./format-duration.ts";
import { useFocusOnMount } from "./use-focus-on-mount.ts";

/** 短い通信も見えるように、棒の幅はこれより細くしない */
const MIN_BAR_PERCENT = 1;

type TraceDetailProps = {
  timeline: TraceTimeline;
  focused: CommunicationEvent | undefined;
  onFocus: (event: CommunicationEvent | undefined) => void;
  onBack: () => void;
};

/** 1 つのトレースの通信を、開始順の横棒で並べる。行を選ぶとグラフでその経路だけを強調する */
export function TraceDetail({ timeline, focused, onFocus, onBack }: TraceDetailProps) {
  const t = useMessages();
  const backRef = useFocusOnMount<HTMLButtonElement>();
  const { events, durationMs, callCount, errorCount, omittedCount } = timeline;
  return (
    <>
      <button ref={backRef} type="button" className="trace-back" onClick={onBack}>
        {t.traces.back}
      </button>
      <p className="trace-summary">
        {formatDuration(durationMs)} / {t.traces.callCount(callCount)}
        {errorCount > 0 && (
          <>
            {" / "}
            <span className="detail-error">{t.detail.errorCount(errorCount)}</span>
          </>
        )}
      </p>
      <ol className="trace-timeline">
        {events.map(function renderCall(event) {
          const isFocused = event.id === focused?.id;
          return (
            <li key={event.id}>
              <CallRow
                event={event}
                timeline={timeline}
                isFocused={isFocused}
                onToggle={onFocus.bind(undefined, isFocused ? undefined : event)}
              />
            </li>
          );
        })}
      </ol>
      {omittedCount > 0 && <p className="detail-empty">{t.traces.omitted(omittedCount)}</p>}
    </>
  );
}

type CallRowProps = {
  event: CommunicationEvent;
  timeline: TraceTimeline;
  isFocused: boolean;
  onToggle: () => void;
};

function CallRow({ event, timeline, isFocused, onToggle }: CallRowProps) {
  const t = useMessages();
  const isError = event.status === "error";
  const totalMs = Math.max(timeline.durationMs, 1);
  const width = Math.max((event.durationMs / totalMs) * 100, MIN_BAR_PERCENT);
  const left = Math.min(((event.startedAt - timeline.startedAt) / totalMs) * 100, 100 - width);
  return (
    <button type="button" className="trace-call" aria-pressed={isFocused} onClick={onToggle}>
      <span className="trace-call-route">
        {event.source} → {event.target}
      </span>
      <span className={isError ? "detail-error" : undefined}>
        {isError && `${t.traces.failed} / `}
        {formatDuration(event.durationMs)}
      </span>
      <span className="trace-call-operation">{event.operation}</span>
      <span className="trace-track">
        <span
          className={`trace-bar trace-bar-${event.status}`}
          style={{ left: `${left}%`, width: `${width}%` }}
        />
      </span>
    </button>
  );
}

import { orderByCaller } from "../../model/call-tree.ts";
import type { CommunicationEvent } from "../../model/communication-event.ts";
import { REPLAY_SPAN_MS } from "../../model/replay.ts";
import type { TraceTimeline } from "../../model/trace-timeline.ts";
import { useMessages } from "../../stores/locale.ts";
import { CallRow } from "./call-row.tsx";
import { formatDuration } from "./format-duration.ts";
import type { BackfillStatus } from "./use-backfill.ts";
import { useFocusOnMount } from "./use-focus-on-mount.ts";
import type { ReplayControl } from "./use-replay.ts";

type TraceDetailProps = {
  timeline: TraceTimeline;
  backfill: BackfillStatus;
  replayControl: ReplayControl;
  focused: CommunicationEvent | undefined;
  onFocus: (event: CommunicationEvent | undefined) => void;
  /** 戻る先の一覧が無いとき（ID で探して開いたとき）は undefined */
  onBack: (() => void) | undefined;
};

/** 1 つのトレースの通信を、呼び出し元の下に字下げして横棒で並べる。行を選ぶとグラフでその経路だけを強調する */
export function TraceDetail(props: TraceDetailProps) {
  const { timeline, backfill, replayControl, focused, onFocus, onBack } = props;
  const { replay, start, stop } = replayControl;
  const isReplaying = replay !== undefined;
  const t = useMessages();
  const backRef = useFocusOnMount<HTMLButtonElement>();
  // 「戻る」が無いときは、検索欄に残ったフォーカスをこちらで受け取る
  const summaryRef = useFocusOnMount<HTMLParagraphElement>(onBack === undefined);
  const { id, events, durationMs, callCount, errorCount, omittedCount, isCountCapped } = timeline;
  const calls = t.traces.callCount(callCount);
  return (
    <>
      <div className="trace-actions">
        {onBack !== undefined && (
          <button ref={backRef} type="button" className="trace-back" onClick={onBack}>
            {t.traces.back}
          </button>
        )}
        <button
          type="button"
          className="trace-replay"
          onClick={isReplaying ? stop : start.bind(undefined, timeline)}
        >
          {isReplaying ? t.traces.stopReplay : t.traces.replay}
        </button>
      </div>
      <p ref={summaryRef} tabIndex={-1} className="trace-summary">
        {formatDuration(durationMs)} / {isCountCapped ? t.traces.atLeast(calls) : calls}
        {isReplaying && ` / ${t.traces.replaying(REPLAY_SPAN_MS / 1000)}`}
        {errorCount > 0 && (
          <>
            {" / "}
            <span className="detail-error">{t.detail.errorCount(errorCount)}</span>
          </>
        )}
      </p>
      <p className="trace-id">{id}</p>
      <div className="trace-chart">
        <ol className="trace-timeline">
          {orderByCaller(events).map(function renderCall({ event, depth }) {
            const isFocused = event.id === focused?.id;
            return (
              <li key={event.id}>
                <CallRow
                  event={event}
                  depth={depth}
                  timeline={timeline}
                  isFocused={isFocused}
                  onToggle={onFocus.bind(undefined, isFocused ? undefined : event)}
                />
              </li>
            );
          })}
        </ol>
        {isReplaying && (
          <div className="trace-playhead" style={{ animationDuration: `${REPLAY_SPAN_MS}ms` }} />
        )}
      </div>
      <p role="status" className="trace-backfill">
        {t.traces.backfill[backfill]}
      </p>
      {omittedCount > 0 && <p className="detail-empty">{t.traces.omitted(omittedCount)}</p>}
    </>
  );
}

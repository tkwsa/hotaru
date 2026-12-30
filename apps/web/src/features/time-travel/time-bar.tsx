import type { Locale } from "../../i18n/messages.ts";
import type { TimeBarMessages } from "../../i18n/time-bar-messages.ts";
import type { History, Timeline } from "../../model/history.ts";
import { selectLocale, useLocale, useMessages } from "../../stores/locale.ts";
import type { ViewSource } from "../../transport/view-source.ts";
import { formatClock } from "./format-clock.ts";
import { TimeTrack } from "./time-track.tsx";
import { SPEEDS, usePastPlayback } from "./use-past-playback.ts";
import { useTimeline } from "./use-timeline.ts";

function describeRecord(timeline: Timeline, t: TimeBarMessages, locale: Locale): string {
  const { recordedFrom, dropped, to } = timeline;
  const clock = formatClock(recordedFrom, to - recordedFrom, locale);
  return dropped ? t.droppedBefore(clock) : t.recordedFrom(clock);
}

/** 履歴の時間の帯。サーバーが履歴を持たないとき（-history 0）と、まだ読めていないときは出さない */
export function TimeBar({ history, view }: { history: History; view: ViewSource }) {
  const t = useMessages().timeBar;
  const locale = useLocale(selectLocale);
  const loaded = useTimeline(history);
  const playback = usePastPlayback(view, history.fetchEvents, loaded);
  const { position, paused, speed, failed, seek, goLive, setPaused, setSpeed } = playback;
  const isPast = position !== undefined;
  // 過去を見ている途中で履歴が無くなっても、ライブに戻る操作は残す
  if (loaded === undefined || (loaded.timeline.buckets.length === 0 && !isPast)) {
    return null;
  }
  const { timeline } = loaded;

  return (
    <section className="time-bar" aria-label={t.label}>
      <div className="time-controls">
        <span role="status" className={isPast ? "time-warning" : "time-status"}>
          {isPast ? failed && t.failed : t.live}
        </span>
        {isPast ? (
          <>
            <button type="button" onClick={setPaused.bind(undefined, !paused)}>
              {paused ? t.play : t.pause}
            </button>
            <fieldset className="time-speeds" aria-label={t.speed}>
              {SPEEDS.map(function renderSpeed(choice) {
                return (
                  <button
                    key={choice}
                    type="button"
                    aria-pressed={choice === speed}
                    onClick={setSpeed.bind(undefined, choice)}
                  >
                    {choice}x
                  </button>
                );
              })}
            </fieldset>
            <span className="time-clock">
              {formatClock(position, timeline.to - timeline.from, locale)}
            </span>
            <button type="button" className="time-live" onClick={goLive}>
              {t.goLive}
            </button>
          </>
        ) : (
          <>
            <span className="time-hint">{t.hint}</span>
            <span className="time-record">{describeRecord(timeline, t, locale)}</span>
          </>
        )}
      </div>
      <TimeTrack timeline={timeline} position={position} onSeek={seek} />
    </section>
  );
}

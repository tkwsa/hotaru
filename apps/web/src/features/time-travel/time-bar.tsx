import type { History } from "../../model/history.ts";
import { selectLocale, useLocale, useMessages } from "../../stores/locale.ts";
import type { ViewSource } from "../../transport/view-source.ts";
import { formatClock } from "./format-clock.ts";
import { TimeTrack } from "./time-track.tsx";
import { SPEEDS, usePastPlayback } from "./use-past-playback.ts";
import { useTimeline } from "./use-timeline.ts";

/** 履歴の時間の帯。サーバーが履歴を持たないとき（-history 0）と、まだ読めていないときは出さない */
export function TimeBar({ history, view }: { history: History; view: ViewSource }) {
  const t = useMessages().timeBar;
  const locale = useLocale(selectLocale);
  const timeline = useTimeline(history);
  const playback = usePastPlayback(view, history.fetchEvents, timeline?.to);
  if (timeline === undefined || timeline.buckets.length === 0) {
    return null;
  }
  const { position, paused, speed, failed, seek, goLive, setPaused, setSpeed } = playback;
  const isPast = position !== undefined;

  return (
    <section className="time-bar" aria-label={t.label}>
      <div className="time-controls">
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
            <span role="status" className="time-warning">
              {failed ? t.failed : ""}
            </span>
            <button type="button" className="time-live" onClick={goLive}>
              {t.goLive}
            </button>
          </>
        ) : (
          <span className="time-hint">
            <strong>{t.live}</strong> {t.hint}
          </span>
        )}
      </div>
      <TimeTrack timeline={timeline} position={position} onSeek={seek} />
    </section>
  );
}

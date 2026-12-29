import { useState } from "react";
import type { Timeline } from "../../model/history.ts";
import { selectLocale, useLocale, useMessages } from "../../stores/locale.ts";
import { formatClock } from "./format-clock.ts";
import { TimelineChart } from "./timeline-chart.tsx";

type TimeTrackProps = {
  timeline: Timeline;
  position: number | undefined;
  onSeek: (time: number) => void;
};

/** 通信数の帯。押すか矢印キーで時刻を選ぶ。ポインターを乗せた区間の件数を文字でも出す */
export function TimeTrack({ timeline, position, onSeek }: TimeTrackProps) {
  const t = useMessages().timeBar;
  const locale = useLocale(selectLocale);
  const [hoverRatio, setHoverRatio] = useState<number>();
  const { from, to, buckets } = timeline;
  const spanMs = to - from;
  const value = Math.min(Math.max(position ?? to, from), to);
  const hoverIndex = hoverRatio === undefined ? undefined : Math.floor(hoverRatio * buckets.length);
  const hovered = hoverIndex === undefined ? undefined : buckets[hoverIndex];

  return (
    <div className="time-track">
      <div
        className="time-track-plot"
        onPointerMove={function showBucket(event) {
          const { left, width } = event.currentTarget.getBoundingClientRect();
          setHoverRatio((event.clientX - left) / width);
        }}
        onPointerLeave={setHoverRatio.bind(undefined, undefined)}
      >
        <TimelineChart timeline={timeline} />
        <input
          type="range"
          min={from}
          max={to}
          step={1000}
          value={value}
          aria-label={t.time}
          aria-valuetext={position === undefined ? t.live : formatClock(value, spanMs, locale)}
          onChange={function chooseTime(event) {
            onSeek(event.target.valueAsNumber);
          }}
        />
        {position !== undefined && (
          <div className="time-playhead" style={{ left: `${((value - from) / spanMs) * 100}%` }} />
        )}
      </div>
      <p className="time-scale">
        <span>{formatClock(from, spanMs, locale)}</span>
        {hovered !== undefined && hoverIndex !== undefined && (
          <span className="time-hover">
            {t.bucket(
              formatClock(from + (spanMs * hoverIndex) / buckets.length, spanMs, locale),
              hovered.count,
              hovered.errors,
            )}
          </span>
        )}
        <span>{t.now}</span>
      </p>
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import type { Timeline } from "../../model/history.ts";
import { selectLocale, useLocale, useMessages } from "../../stores/locale.ts";
import { formatClock } from "./format-clock.ts";
import { TimelineChart } from "./timeline-chart.tsx";

type TimeTrackProps = {
  timeline: Timeline;
  /** 再生している時刻。ライブを見ているときは undefined */
  position: number | undefined;
  onSeek: (time: number) => void;
};

/** 通信数の帯。押すか矢印キーで時刻を選ぶ。ポインターを乗せた区間の件数を文字でも出す */
export function TimeTrack({ timeline, position, onSeek }: TimeTrackProps) {
  const t = useMessages().timeBar;
  const locale = useLocale(selectLocale);
  const [hoverRatio, setHoverRatio] = useState<number>();
  const inputRef = useRef<HTMLInputElement>(null);
  const { from, to, buckets } = timeline;
  const spanMs = to - from;
  const isLive = position === undefined;
  const value = Math.min(Math.max(position ?? to, from), to);

  const wasLive = useRef(isLive);
  useEffect(
    function reclaimFocus() {
      // ライブに戻ると再生の操作ボタンが消える。そこにあったフォーカスをスライダーで受け取る
      if (isLive && !wasLive.current && document.activeElement === document.body) {
        inputRef.current?.focus({ preventScroll: true });
      }
      wasLive.current = isLive;
    },
    [isLive],
  );

  /** 帯の左端を 0、右端を 1 とした位置にある区間の、時刻と件数 */
  function describe(ratio: number): string {
    const index = Math.min(Math.floor(ratio * buckets.length), buckets.length - 1);
    const clock = formatClock(from + (spanMs * index) / buckets.length, spanMs, locale);
    return t.bucket(clock, buckets[index]?.count ?? 0, buckets[index]?.errors ?? 0);
  }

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
          ref={inputRef}
          type="range"
          min={from}
          max={to}
          step={1000}
          value={value}
          aria-label={t.time}
          aria-valuetext={isLive ? t.live : describe((value - from) / spanMs)}
          onChange={function chooseTime(event) {
            onSeek(event.target.valueAsNumber);
          }}
        />
        {!isLive && (
          <div className="time-playhead" style={{ left: `${((value - from) / spanMs) * 100}%` }} />
        )}
      </div>
      <p className="time-scale">
        <span>{formatClock(from, spanMs, locale)}</span>
        {hoverRatio !== undefined && buckets.length > 0 && (
          <span className="time-hover">{describe(Math.max(hoverRatio, 0))}</span>
        )}
        <span>{t.now}</span>
      </p>
    </div>
  );
}

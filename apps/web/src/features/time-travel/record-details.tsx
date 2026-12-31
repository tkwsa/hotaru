import type { Timeline } from "../../model/history.ts";
import { estimateRetention } from "../../model/retention.ts";
import { selectLocale, useLocale, useMessages } from "../../stores/locale.ts";
import { formatClock } from "./format-clock.ts";

type RecordDetailsProps = { timeline: Timeline; isInBrowser: boolean };

/** 記録の始まり。押すと、どれだけ保存していて、いつ消えるかを出す */
export function RecordDetails({ timeline, isInBrowser }: RecordDetailsProps) {
  const t = useMessages().timeBar.record;
  const locale = useLocale(selectLocale);
  const { recordedFrom, to, dropped, count, capacity, droppedCount, lastRecordedAt } = timeline;
  const start = formatClock(recordedFrom, to - recordedFrom, locale);
  const retentionMs = estimateRetention(timeline);
  return (
    <details className="time-record">
      <summary>{dropped ? t.droppedBefore(start) : t.recordedFrom(start)}</summary>
      <ul>
        <li>{t.usage(count, capacity)}</li>
        {dropped && <li>{t.dropped(droppedCount)}</li>}
        {lastRecordedAt > 0 && (
          <li>{t.lastRecorded(formatClock(lastRecordedAt, to - lastRecordedAt, locale))}</li>
        )}
        {retentionMs !== undefined && <li>{t.retention(retentionMs)}</li>}
        <li>{isInBrowser ? t.lostOnReload : t.lostOnRestart}</li>
      </ul>
    </details>
  );
}

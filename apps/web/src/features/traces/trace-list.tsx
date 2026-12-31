import type { History } from "../../model/history.ts";
import type { Selection } from "../../model/selection.ts";
import { selectIsPast, useCommunicationStats } from "../../stores/communication-stats.ts";
import { useMessages } from "../../stores/locale.ts";
import type { Inspector } from "../inspector/use-inspector.ts";
import { BufferedTraces } from "./buffered-traces.tsx";
import { RecordedTraces } from "./recorded-traces.tsx";
import { useFocusOnMount } from "./use-focus-on-mount.ts";
import type { ListControl } from "./use-list-options.ts";

const MINUTE_MS = 60_000;
const PERIODS = [5, 15, 60];

type TraceListProps = {
  history: History;
  inspector: Inspector;
  selection: Selection;
  control: ListControl;
};

/** 選択したサービス・経路・ホストを通ったトレースの一覧。過去を見ているあいだは、再生した分だけを出す */
export function TraceList({ history, inspector, selection, control }: TraceListProps) {
  const t = useMessages();
  const isPast = useCommunicationStats(selectIsPast);
  const { options, narrow, showMore } = control;
  const { errorsOnly, minutes, limit } = options;
  // トレースから戻ってきたときは、消えた「戻る」の代わりに見出しへフォーカスを移す
  const headingRef = useFocusOnMount<HTMLHeadingElement>(inspector.hasReturned);
  const periodMs = minutes === 0 ? undefined : minutes * MINUTE_MS;

  return (
    <section>
      <div className="trace-list-header">
        <h3 ref={headingRef} tabIndex={-1}>
          {t.traces.list.recent}
        </h3>
        {!isPast && (
          <select
            value={minutes}
            aria-label={t.traces.list.period}
            onChange={function choosePeriod(event) {
              narrow({ minutes: Number(event.target.value) });
            }}
          >
            <option value={0}>{t.traces.list.allTime}</option>
            {PERIODS.map(function renderPeriod(option) {
              return (
                <option key={option} value={option}>
                  {t.traces.list.lastMinutes(option)}
                </option>
              );
            })}
          </select>
        )}
        <label>
          <input
            type="checkbox"
            checked={errorsOnly}
            onChange={function toggleErrorsOnly(event) {
              narrow({ errorsOnly: event.target.checked });
            }}
          />
          {t.traces.list.withErrors}
        </label>
      </div>
      {isPast ? (
        <BufferedTraces
          selection={selection}
          errorsOnly={errorsOnly}
          periodMs={undefined}
          onOpen={inspector.openTrace}
        />
      ) : (
        <RecordedTraces
          // 条件を変えたら、前の一覧から開こうとしていたトレースはやめる
          key={`${errorsOnly}-${minutes}`}
          history={history}
          inspector={inspector}
          selection={selection}
          errorsOnly={errorsOnly}
          periodMs={periodMs}
          limit={limit}
          onMore={showMore}
        />
      )}
    </section>
  );
}

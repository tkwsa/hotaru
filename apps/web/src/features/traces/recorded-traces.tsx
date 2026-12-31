import { useMemo, useState } from "react";
import type { History } from "../../model/history.ts";
import type { Selection } from "../../model/selection.ts";
import { MAX_LISTED_TRACES } from "../../model/trace-summary.ts";
import { selectLocale, useLocale, useMessages } from "../../stores/locale.ts";
import type { Inspector } from "../inspector/use-inspector.ts";
import { formatClock } from "../time-travel/format-clock.ts";
import { BufferedTraces } from "./buffered-traces.tsx";
import { TraceRows } from "./trace-rows.tsx";
import { useTraceList } from "./use-trace-list.ts";
import { useTraceSearch } from "./use-trace-search.ts";

const PAGE_SIZE = 10;

type RecordedTracesProps = {
  history: History;
  inspector: Inspector;
  selection: Selection;
  errorsOnly: boolean;
  periodMs: number | undefined;
};

/** 履歴から探した一覧。描画のために間引かれた通信や、接続する前の通信のトレースも出る */
export function RecordedTraces(props: RecordedTracesProps) {
  const { history, inspector, selection, errorsOnly, periodMs } = props;
  const t = useMessages();
  const locale = useLocale(selectLocale);
  const [isHeld, setIsHeld] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const filter = useMemo(
    function createFilter() {
      return { selection, errorsOnly, periodMs };
    },
    [selection, errorsOnly, periodMs],
  );
  const { listing, hasFailed } = useTraceList(history.fetchTraces, filter, limit, isHeld);
  const { status, search } = useTraceSearch(
    history.findTraceEvents,
    inspector,
    inspector.openTrace,
  );

  if (listing?.enabled === false) {
    return (
      <>
        <p className="detail-empty">{t.traces.list.noHistory}</p>
        <BufferedTraces
          selection={selection}
          errorsOnly={errorsOnly}
          onOpen={inspector.openTrace}
        />
      </>
    );
  }
  const statusText = {
    idle: hasFailed ? t.traces.list.failed : "",
    searching: t.traces.searching,
    missing: t.traces.list.gone,
    failed: t.traces.searchFailed,
  }[status];
  return (
    <>
      {listing === undefined && !hasFailed && <p className="detail-empty">{t.traces.searching}</p>}
      {listing?.traces.length === 0 && <p className="detail-empty">{t.traces.empty}</p>}
      {listing !== undefined && listing.traces.length > 0 && (
        <TraceRows
          traces={listing.traces}
          selection={selection}
          onOpen={search}
          onHold={setIsHeld}
        />
      )}
      <p role="status" className="trace-list-status">
        {statusText}
      </p>
      {listing?.hasMore && limit < MAX_LISTED_TRACES && (
        <button
          type="button"
          className="trace-more"
          onClick={setLimit.bind(undefined, Math.min(limit * 2, MAX_LISTED_TRACES))}
        >
          {t.traces.list.more}
        </button>
      )}
      {listing?.hasMore === false && (
        <p className="detail-empty">
          {t.traces.list.recordedFrom(
            formatClock(listing.recordedFrom, Date.now() - listing.recordedFrom, locale),
          )}
        </p>
      )}
    </>
  );
}

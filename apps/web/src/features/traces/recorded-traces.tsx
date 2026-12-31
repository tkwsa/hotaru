import { useMemo, useState } from "react";
import type { History } from "../../model/history.ts";
import type { Selection } from "../../model/selection.ts";
import { useMessages } from "../../stores/locale.ts";
import type { Inspector } from "../inspector/use-inspector.ts";
import { BufferedTraces } from "./buffered-traces.tsx";
import { ListEnd } from "./list-end.tsx";
import { TraceRows } from "./trace-rows.tsx";
import { useTraceList } from "./use-trace-list.ts";
import { useTraceSearch } from "./use-trace-search.ts";

type RecordedTracesProps = {
  history: History;
  inspector: Inspector;
  selection: Selection;
  errorsOnly: boolean;
  periodMs: number | undefined;
  limit: number;
  onMore: () => void;
};

/** 履歴から探した一覧。描画のために間引かれた通信や、接続する前の通信のトレースも出る */
export function RecordedTraces(props: RecordedTracesProps) {
  const { history, inspector, selection, errorsOnly, periodMs, limit, onMore } = props;
  const t = useMessages().traces;
  const [isHeld, setIsHeld] = useState(false);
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
        <p className="detail-empty">{t.list.noHistory}</p>
        <BufferedTraces
          selection={selection}
          errorsOnly={errorsOnly}
          periodMs={periodMs}
          onOpen={inspector.openTrace}
        />
      </>
    );
  }
  const emptyText = listing?.traces.length === 0 ? t.empty : "";
  const listText = listing === undefined ? t.searching : emptyText;
  const openText = {
    idle: "",
    searching: t.searching,
    missing: t.list.gone,
    failed: t.searchFailed,
  }[status];
  return (
    <>
      <p role="status" className="trace-list-status">
        {hasFailed ? t.list.failed : listText}
      </p>
      <p role="status" className="trace-list-status">
        {openText}
      </p>
      {listing !== undefined && listing.traces.length > 0 && (
        <TraceRows
          traces={listing.traces}
          selection={selection}
          onOpen={search}
          onHold={setIsHeld}
        />
      )}
      {listing !== undefined && <ListEnd listing={listing} limit={limit} onMore={onMore} />}
    </>
  );
}

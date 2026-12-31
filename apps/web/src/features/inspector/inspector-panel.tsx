import { hostLabel } from "../../model/grouping.ts";
import type { History } from "../../model/history.ts";
import type { Selection } from "../../model/selection.ts";
import { useMessages } from "../../stores/locale.ts";
import { ServiceLogs, TraceLogs } from "../logs/log-list.tsx";
import { TraceDetail } from "../traces/trace-detail.tsx";
import { TraceList } from "../traces/trace-list.tsx";
import { useListOptions } from "../traces/use-list-options.ts";
import { CommunicationDetail } from "./communication-detail.tsx";
import type { Inspector } from "./use-inspector.ts";

function titleOf(selection: Selection, unknownHost: string): string {
  if (selection.kind === "edge") {
    return `${selection.source} → ${selection.target}`;
  }
  return selection.kind === "host" ? hostLabel(selection.id, unknownHost) : selection.id;
}

type InspectorPanelProps = { inspector: Inspector; history: History };

/** 選択したサービス・経路・ホストの詳細。トレースを開いているあいだは、代わりにその中身を出す（選択が無くても開ける） */
export function InspectorPanel({ inspector, history }: InspectorPanelProps) {
  const t = useMessages();
  const {
    selection,
    timeline,
    backfill,
    replayControl,
    focusedCall,
    select,
    openTrace,
    focusCall,
  } = inspector;
  const { fetchLogs } = history;
  const listControl = useListOptions(selection);
  const isTraceOpen = timeline !== undefined;
  if (selection === undefined && !isTraceOpen) {
    return null;
  }
  const title = selection === undefined ? undefined : titleOf(selection, t.places.unknownHost);

  return (
    <aside className="detail" aria-label={isTraceOpen ? t.traces.label : t.detail.label}>
      <header className="detail-header">
        <h2>{isTraceOpen ? timeline.events[0]?.operation : title}</h2>
        <button
          type="button"
          className="detail-close"
          onClick={select.bind(undefined, undefined)}
          aria-label={t.detail.close}
        >
          ×
        </button>
      </header>
      {isTraceOpen && (
        <TraceDetail
          key={timeline.id}
          timeline={timeline}
          backfill={backfill}
          replayControl={replayControl}
          focused={focusedCall}
          onFocus={focusCall}
          onBack={selection === undefined ? undefined : openTrace.bind(undefined, undefined)}
        />
      )}
      {isTraceOpen && (
        <TraceLogs key={`logs-${timeline.id}`} fetchLogs={fetchLogs} traceId={timeline.id} />
      )}
      {!isTraceOpen && selection !== undefined && (
        <>
          <CommunicationDetail selection={selection} />
          <TraceList
            key={`${selection.kind}-${title}`}
            history={history}
            inspector={inspector}
            selection={selection}
            control={listControl}
          />
          {selection.kind === "node" && (
            <ServiceLogs key={`logs-${title}`} fetchLogs={fetchLogs} service={selection.id} />
          )}
        </>
      )}
    </aside>
  );
}

import type { Selection } from "../../model/selection.ts";
import { useMessages } from "../../stores/locale.ts";
import { TraceDetail } from "../traces/trace-detail.tsx";
import { TraceList } from "../traces/trace-list.tsx";
import { CommunicationDetail } from "./communication-detail.tsx";
import type { Inspector } from "./use-inspector.ts";

function titleOf(selection: Selection): string {
  return selection.kind === "node" ? selection.id : `${selection.source} → ${selection.target}`;
}

/** 選択したサービスか経路の詳細。トレースを開いているあいだは、代わりにその中身を出す */
export function InspectorPanel({ inspector }: { inspector: Inspector }) {
  const t = useMessages();
  const {
    selection,
    timeline,
    replayControl,
    focusedCall,
    hasReturned,
    select,
    openTrace,
    focusCall,
  } = inspector;
  if (selection === undefined) {
    return null;
  }
  const title = titleOf(selection);
  const isTraceOpen = timeline !== undefined;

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
      {isTraceOpen ? (
        <TraceDetail
          timeline={timeline}
          replayControl={replayControl}
          focused={focusedCall}
          onFocus={focusCall}
          onBack={openTrace.bind(undefined, undefined)}
        />
      ) : (
        <>
          <CommunicationDetail selection={selection} />
          <TraceList
            key={title}
            selection={selection}
            onOpen={openTrace}
            focusOnMount={hasReturned}
          />
        </>
      )}
    </aside>
  );
}

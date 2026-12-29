import { useState } from "react";
import { MAX_TRACES } from "../../model/trace-buffer.ts";
import type { FindTraceEvents } from "../../model/trace-history.ts";
import { useMessages } from "../../stores/locale.ts";
import type { Inspector } from "../inspector/use-inspector.ts";
import { useTraceSearch } from "./use-trace-search.ts";

type TraceSearchProps = {
  /** サーバーの履歴を探す関数。サーバーが無いデモでは undefined */
  findInHistory: FindTraceEvents | undefined;
  inspector: Inspector;
};

/** ログなどで見つけた ID から、そのトレースを開く */
export function TraceSearch({ findInHistory, inspector }: TraceSearchProps) {
  const t = useMessages();
  const [id, setId] = useState("");
  const { status, search, cancel } = useTraceSearch(findInHistory, inspector, inspector.openTrace);
  const statusText = {
    idle: "",
    searching: t.traces.searching,
    missing: findInHistory === undefined ? t.traces.notFound(MAX_TRACES) : t.traces.notInHistory,
    failed: t.traces.searchFailed,
  }[status];

  function submit(event: React.SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    void search(id);
  }

  return (
    <form className="trace-search" onSubmit={submit}>
      <input
        type="search"
        value={id}
        placeholder={t.traces.searchById}
        aria-label={t.traces.searchById}
        autoComplete="off"
        spellCheck={false}
        onChange={function changeId(event) {
          setId(event.target.value);
          cancel();
        }}
      />
      <p role="status">{statusText}</p>
    </form>
  );
}

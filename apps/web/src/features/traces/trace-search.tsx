import { useState } from "react";
import type { Trace } from "../../model/trace.ts";
import { MAX_TRACES } from "../../model/trace-buffer.ts";
import { useMessages } from "../../stores/locale.ts";
import { TRACES } from "../../stores/traces.ts";

/** ログなどで見つけた ID から、そのトレースを開く */
export function TraceSearch({ onOpen }: { onOpen: (trace: Trace) => void }) {
  const t = useMessages();
  const [id, setId] = useState("");
  const [isMissing, setIsMissing] = useState(false);

  function search(event: React.SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (id.trim() === "") {
      return;
    }
    const trace = TRACES.findById(id);
    setIsMissing(trace === undefined);
    if (trace !== undefined) {
      onOpen(trace);
    }
  }

  return (
    <form className="trace-search" onSubmit={search}>
      <input
        type="search"
        value={id}
        placeholder={t.traces.searchById}
        aria-label={t.traces.searchById}
        autoComplete="off"
        spellCheck={false}
        onChange={function changeId(event) {
          setId(event.target.value);
          setIsMissing(false);
        }}
      />
      <p role="status">{isMissing ? t.traces.notFound(MAX_TRACES) : ""}</p>
    </form>
  );
}

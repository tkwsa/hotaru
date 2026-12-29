import { useRef, useState } from "react";
import { addToTrace, createTrace, normalizeTraceId, type Trace } from "../../model/trace.ts";
import type { FindTraceEvents } from "../../model/trace-history.ts";
import { TRACES } from "../../stores/traces.ts";

export type SearchStatus = "idle" | "searching" | "missing" | "failed";

export type TraceSearchControl = {
  status: SearchStatus;
  search: (id: string) => Promise<void>;
  /** 探している途中ならやめる */
  cancel: () => void;
};

/** ID でトレースを探して開く。ブラウザが覚えていなければ、サーバーの履歴（あれば）から探す */
export function useTraceSearch(
  findInHistory: FindTraceEvents | undefined,
  onOpen: (trace: Trace) => void,
): TraceSearchControl {
  const [status, setStatus] = useState<SearchStatus>("idle");
  const pending = useRef<AbortController>(undefined);

  function cancel(): void {
    pending.current?.abort();
    pending.current = undefined;
    setStatus("idle");
  }

  function open(trace: Trace): void {
    setStatus("idle");
    onOpen(trace);
  }

  async function search(input: string): Promise<void> {
    cancel();
    const id = normalizeTraceId(input);
    if (id === "") {
      return;
    }
    const known = TRACES.findById(id);
    if (known !== undefined) {
      open(known);
      return;
    }
    if (findInHistory === undefined) {
      setStatus("missing");
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    setStatus("searching");
    try {
      const events = await findInHistory(id, controller.signal);
      if (controller.signal.aborted) {
        return;
      }
      if (events.length === 0) {
        setStatus("missing");
        return;
      }
      const trace = createTrace(id);
      for (const event of events) {
        addToTrace(trace, event);
      }
      open(trace);
    } catch (error) {
      if (!controller.signal.aborted) {
        console.warn("Could not search the trace history", error);
        setStatus("failed");
      }
    }
  }

  return { status, search, cancel };
}

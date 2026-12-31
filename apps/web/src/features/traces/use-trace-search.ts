import { useEffect, useRef, useState } from "react";
import type { FindTraceEvents } from "../../model/history.ts";
import { addToTrace, createTrace, normalizeTraceId, type Trace } from "../../model/trace.ts";
import { TRACES } from "../../stores/traces.ts";
import { hasMovedOn, type InspectorView } from "./has-moved-on.ts";

export type SearchStatus = "idle" | "searching" | "missing" | "failed";

export type TraceSearchControl = {
  status: SearchStatus;
  search: (id: string) => Promise<void>;
  /** 探している途中ならやめる */
  cancel: () => void;
};

/** ID でトレースを探して開く。直近のトレースに無ければ、履歴から探す */
export function useTraceSearch(
  findInHistory: FindTraceEvents,
  view: InspectorView,
  onOpen: (trace: Trace) => void,
): TraceSearchControl {
  const [status, setStatus] = useState<SearchStatus>("idle");
  const pending = useRef<AbortController>(undefined);
  const latestView = useRef(view);
  useEffect(function rememberView() {
    latestView.current = view;
  });
  useEffect(function abandonOnUnmount() {
    return function abandon() {
      pending.current?.abort();
    };
  }, []);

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
    const controller = new AbortController();
    pending.current = controller;
    setStatus("searching");
    const viewAtStart = latestView.current;
    try {
      const events = await findInHistory(id, controller.signal);
      if (controller.signal.aborted) {
        return;
      }
      // 待っている間に別のものを見始めていたら、割り込んで開かない
      if (hasMovedOn(viewAtStart, latestView.current)) {
        setStatus("idle");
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

import type { CommunicationEvent } from "./communication-event.ts";

/** 記録に残っているトレースの通信を取り出す。無ければ空。取り出せなければ reject する */
export type FindTraceEvents = (
  id: string,
  signal: AbortSignal,
) => Promise<readonly CommunicationEvent[]>;

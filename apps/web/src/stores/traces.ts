import type { CommunicationEvent } from "../model/communication-event.ts";
import type { Trace } from "../model/trace.ts";
import { TraceBuffer, type TraceQuery } from "../model/trace-buffer.ts";

/** 今のトレースと、過去を見ているあいだに流れたトレース。読むときは見ているほうを返す */
export class TraceStore {
  private readonly live = new TraceBuffer();
  private past: TraceBuffer | undefined;
  /** 今の通信の記録は、過去を見ているあいだも続ける */
  readonly record = this.live.record;

  private get shown(): TraceBuffer {
    return this.past ?? this.live;
  }

  recordPast(event: CommunicationEvent): void {
    this.past?.record(event);
  }

  /** 過去を見始めるか、別の時刻に飛ぶ。開いているトレースは、開いた側が持ち続ける */
  showPast(): void {
    this.shown.pin(undefined);
    this.past = new TraceBuffer();
  }

  showLive(): void {
    this.past = undefined;
  }

  pin(trace: Trace | undefined): void {
    this.shown.pin(trace);
  }

  findById(id: string): Trace | undefined {
    return this.shown.findById(id) ?? this.live.findById(id);
  }

  find(query: TraceQuery): Trace[] {
    return this.shown.find(query);
  }
}

/** 直近のトレース。ページを開いている間だけ残る */
export const TRACES = new TraceStore();

import type { CommunicationEvent } from "../model/communication-event.ts";
import type { Trace } from "../model/trace.ts";
import { TraceBuffer, type TraceQuery } from "../model/trace-buffer.ts";

/** 今のトレースと、過去を見ているあいだに流れたトレース。読むときは見ているほうを返す */
export class TraceStore {
  private readonly live = new TraceBuffer();
  private past: TraceBuffer | undefined;
  /** 今の通信の記録は、過去を見ているあいだも続ける */
  readonly record = this.live.record;

  recordPast(event: CommunicationEvent): void {
    this.past?.record(event);
  }

  /** 過去を見始めるか、別の時刻に飛ぶ */
  showPast(): void {
    this.past = new TraceBuffer();
  }

  showLive(): void {
    this.past = undefined;
  }

  /** 過去を見ているあいだに検索などで開いたトレースは、過去の一覧には混ぜない */
  pin(trace: Trace | undefined): void {
    if (this.past === undefined) {
      this.live.pin(trace);
      return;
    }
    const isListed = trace !== undefined && this.past.findById(trace.id) === trace;
    this.past.pin(isListed ? trace : undefined);
  }

  /** 過去のほうは探さない。再生した分しか無く、途中で切れたトレースを全部だと見せてしまう */
  findById(id: string): Trace | undefined {
    return this.live.findById(id);
  }

  find(query: TraceQuery): Trace[] {
    return (this.past ?? this.live).find(query);
  }
}

/** 直近のトレース。ページを開いている間だけ残る */
export const TRACES = new TraceStore();

import type { CommunicationEvent } from "./communication-event.ts";
import { isEdgeHighlighted, type Selection } from "./selection.ts";
import { addToTrace, createTrace, type Trace } from "./trace.ts";

export const MAX_TRACES = 200;

export type TraceQuery = { selection: Selection; errorsOnly: boolean; limit: number };

/**
 * 直近のトレースをメモリに持つ。通信のたびに呼ばれるので、React の state にはせずその場で書き換える。
 * 上限を超えたら、最初の通信が届いた順に古いものから捨てる。
 */
export class TraceBuffer {
  private readonly traces = new Map<string, Trace>();
  private readonly capacity: number;
  private pinned: Trace | undefined;
  /** 購読の listener としてそのまま渡せるように this を束縛しておく */
  readonly record = this.add.bind(this);

  constructor(capacity = MAX_TRACES) {
    this.capacity = capacity;
  }

  private add(event: CommunicationEvent): void {
    if (event.traceId === "") {
      return;
    }
    let trace = this.traces.get(event.traceId);
    if (trace === undefined) {
      trace = createTrace(event.traceId);
      this.traces.set(trace.id, trace);
      this.evict();
    }
    addToTrace(trace, event);
  }

  /**
   * 表示中のトレースを捨てないようにする。一覧に出ている間に捨てられていたら戻し、
   * その後に届いた通信で同じ ID のトレースが作り直されていたら、そちらの通信も引き取る。
   */
  pin(trace: Trace | undefined): void {
    this.pinned = trace;
    if (trace !== undefined) {
      const current = this.traces.get(trace.id);
      if (current !== undefined && current !== trace) {
        for (const event of current.events) {
          addToTrace(trace, event);
        }
        trace.omittedCount += current.omittedCount;
      }
      this.traces.set(trace.id, trace);
    }
    this.evict();
  }

  /** 貼り付けた ID で探す。ID は小文字の 16 進数で届くので、大文字と前後の空白を許す */
  findById(id: string): Trace | undefined {
    return this.traces.get(id.trim().toLowerCase());
  }

  /** 選択したサービスか経路を通ったトレースを、新しい順に返す */
  find({ selection, errorsOnly, limit }: TraceQuery): Trace[] {
    function matches(event: CommunicationEvent): boolean {
      return isEdgeHighlighted(selection, event);
    }
    const found: Trace[] = [];
    for (const trace of [...this.traces.values()].reverse()) {
      if (found.length === limit) {
        break;
      }
      if (trace.events.some(matches) && (!errorsOnly || trace.errorCount > 0)) {
        found.push(trace);
      }
    }
    return found;
  }

  private evict(): void {
    for (const trace of this.traces.values()) {
      if (this.traces.size <= this.capacity) {
        return;
      }
      if (trace !== this.pinned) {
        this.traces.delete(trace.id);
      }
    }
  }
}

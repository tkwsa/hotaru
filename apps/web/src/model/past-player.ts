import type { CommunicationEvent } from "./communication-event.ts";
import type { FetchEvents } from "./history.ts";

/** 1 回に取り出す長さと、残りがどれだけになったら次を取り出すか。どちらも再生にかかる時間で数える */
const CHUNK_MS = 5000;
const AHEAD_MS = 3000;
/** 時刻を選ぶ操作が落ち着くまで、取り出しを待つ時間 */
const SETTLE_MS = 150;
const RETRY_MS = 2000;
/** 頼んだ終わりまで返ってこなかったときの間隔。今に近いところで、続けざまに問い合わせない */
const SHORT_WINDOW_WAIT_MS = 250;

export type PastPlayerOptions = {
  from: number;
  fetchEvents: FetchEvents;
  /** 再生の時刻が追いついた通信を、開始順にまとめて渡す */
  onEvents: (events: readonly CommunicationEvent[]) => void;
};

/** 履歴を少しずつ先読みしながら、過去の時刻から通信を流す。時計は持たず、advance で進める */
export class PastPlayer {
  /** 再生している時刻。Unix ミリ秒 */
  position: number;
  /** 直近の取り出しに失敗した。間を空けて取り出し直す */
  failed = false;
  private readonly options: PastPlayerOptions;
  private readonly controller = new AbortController();
  private queue: readonly CommunicationEvent[] = [];
  private loadedTo: number;
  private loading = false;
  private waitMs = SETTLE_MS;

  constructor(options: PastPlayerOptions) {
    this.options = options;
    this.position = options.from;
    this.loadedTo = options.from;
  }

  /** deltaMs だけ時間を進める。取り出しが間に合わなければ、届くまでその場で待つ */
  advance(deltaMs: number, speed: number): void {
    this.waitMs = Math.max(0, this.waitMs - deltaMs);
    const target = Math.min(this.position + deltaMs * speed, this.loadedTo);
    const rest = this.queue.findIndex(function isLater(event) {
      return event.startedAt >= target;
    });
    const count = rest === -1 ? this.queue.length : rest;
    if (count > 0) {
      const due = this.queue.slice(0, count);
      this.queue = this.queue.slice(count);
      this.options.onEvents(due);
    }
    this.position = target;
    const isLow = this.loadedTo - this.position < AHEAD_MS * speed;
    if (isLow && !this.loading && this.waitMs === 0) {
      void this.load(CHUNK_MS * speed);
    }
  }

  stop(): void {
    this.controller.abort();
  }

  private async load(lengthMs: number): Promise<void> {
    const { signal } = this.controller;
    const from = this.loadedTo;
    const asked = from + lengthMs;
    this.loading = true;
    try {
      const { events, to } = await this.options.fetchEvents(from, asked, signal);
      this.queue = [...this.queue, ...events];
      this.loadedTo = Math.max(from, to);
      this.failed = false;
      this.waitMs = to < asked ? SHORT_WINDOW_WAIT_MS : 0;
    } catch (error) {
      if (!signal.aborted) {
        console.warn("Could not read the history", error);
        this.failed = true;
        this.waitMs = RETRY_MS;
      }
    }
    this.loading = false;
  }
}

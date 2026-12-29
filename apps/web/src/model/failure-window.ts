import type { CommunicationEvent } from "./communication-event.ts";
import { traceFailures } from "./failure-path.ts";

/** 判定に使う長さ */
export const WINDOW_SECONDS = 30;
/**
 * 呼び出し先の失敗は、呼び出し元の失敗より遅れて届くことがある。
 * 届いてすぐの失敗は原因か巻き添えか決められないので、これだけ待ってから数える。
 * 古いほうも、片方だけ先に消えないよう同じだけ長く残す。
 */
const SETTLE_SECONDS = 5;

type Failure = { event: CommunicationEvent; second: number };

/** あるサービスが起点になった失敗 */
export type ServiceFailures = {
  failures: readonly CommunicationEvent[];
  /** 成功も含めて、このサービスが受けた通信の件数 */
  callCount: number;
};

/** 直近の失敗と、サービスごとの通信の件数。流量が多くてもメモリを使わないよう、成功は件数だけ持つ */
export class FailureWindow {
  private readonly failures = new Map<string, Failure>();
  /** 届いた秒 → 受けたサービス → 件数 */
  private readonly counts = new Map<number, Map<string, number>>();

  /** サーバーとブラウザの時計はずれうるので、開始時刻ではなく届いた時刻で数える */
  add(event: CommunicationEvent, now: number): void {
    const second = Math.floor(now / 1000);
    let counts = this.counts.get(second);
    if (counts === undefined) {
      counts = new Map();
      this.counts.set(second, counts);
      this.expire(second);
    }
    counts.set(event.target, (counts.get(event.target) ?? 0) + 1);
    if (event.status === "error" && !this.failures.has(event.id)) {
      this.failures.set(event.id, { event, second });
    }
  }

  /** 起点になったサービスごとに、失敗をまとめる */
  read(now: number): Map<string, ServiceFailures> {
    const second = Math.floor(now / 1000);
    this.expire(second);
    const to = second - SETTLE_SECONDS;
    const from = to - WINDOW_SECONDS;
    const origins = new Map<string, CommunicationEvent[]>();
    const { callers } = traceFailures(this.events());
    const passedOn = new Set(callers.values());
    for (const { event, second: arrived } of this.failures.values()) {
      if (arrived < from || arrived >= to || passedOn.has(event)) {
        continue;
      }
      const known = origins.get(event.target);
      if (known === undefined) {
        origins.set(event.target, [event]);
      } else {
        known.push(event);
      }
    }
    const result = new Map<string, ServiceFailures>();
    for (const [service, failures] of origins) {
      result.set(service, { failures, callCount: this.countCalls(service, from, to) });
    }
    return result;
  }

  /** 残っている失敗すべて。まだ数えないものも含む */
  events(): CommunicationEvent[] {
    return Array.from(this.failures.values(), function eventOf({ event }) {
      return event;
    });
  }

  private countCalls(service: string, from: number, to: number): number {
    let total = 0;
    for (let second = from; second < to; second++) {
      total += this.counts.get(second)?.get(service) ?? 0;
    }
    return total;
  }

  private expire(second: number): void {
    const oldest = second - WINDOW_SECONDS - SETTLE_SECONDS * 2;
    for (const key of this.counts.keys()) {
      if (key < oldest) {
        this.counts.delete(key);
      }
    }
    for (const [id, failure] of this.failures) {
      if (failure.second < oldest) {
        this.failures.delete(id);
      }
    }
  }
}

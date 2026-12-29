import type { CommunicationEvent } from "./communication-event.ts";
import { type FailureGraph, linkFailures } from "./failure-path.ts";
import { RecentCalls } from "./recent-calls.ts";

/** 判定に使う長さ */
export const WINDOW_SECONDS = 30;

type Failure = { event: CommunicationEvent; second: number };

/** あるサービスが起点になった失敗 */
export type ServiceFailures = {
  failures: readonly CommunicationEvent[];
  /** 成功も含めて、このサービスが受けた通信の件数 */
  callCount: number;
};
export type RecentFailures = {
  services: ReadonlyMap<string, ServiceFailures>;
  graph: FailureGraph;
};

/** 直近の失敗と、サービスごとの通信の件数 */
export class FailureWindow {
  private readonly failures = new Map<string, Failure>();
  private readonly calls = new RecentCalls();
  private readonly settleSeconds: number;

  /**
   * 呼び出し先の失敗は、呼び出し元の失敗より遅れて届くことがある。届いてすぐの失敗は原因か巻き添えか
   * 決められないので、settleSeconds だけ待ってから数える。古いほうも、片方だけ先に消えないよう同じだけ残す。
   */
  constructor(settleSeconds: number) {
    this.settleSeconds = settleSeconds;
  }

  /** サーバーとブラウザの時計はずれうるので、開始時刻ではなく届いた時刻で数える */
  add(event: CommunicationEvent, now: number): void {
    const second = Math.floor(now / 1000);
    this.calls.add(event, second);
    if (event.status === "error" && !this.failures.has(event.id)) {
      this.failures.set(event.id, { event, second });
    }
  }

  /** 起点になったサービスごとに、失敗をまとめる */
  read(now: number): RecentFailures {
    const second = Math.floor(now / 1000);
    this.expire(second);
    const to = second - this.settleSeconds;
    const from = to - WINDOW_SECONDS;
    const events = Array.from(this.failures.values(), eventOf);
    const graph = linkFailures(events, this.calls.hasSucceeded.bind(this.calls));
    const passedOn = new Set(graph.callers.values());
    const services = new Map<string, { failures: CommunicationEvent[]; callCount: number }>();
    for (const { event, second: arrived } of this.failures.values()) {
      if (arrived < from || arrived >= to || passedOn.has(event)) {
        continue;
      }
      const known = services.get(event.target);
      if (known === undefined) {
        const callCount = this.calls.count(event.target, from, to);
        services.set(event.target, { failures: [event], callCount });
      } else {
        known.failures.push(event);
      }
    }
    return { services, graph };
  }

  private expire(second: number): void {
    const oldest = second - WINDOW_SECONDS - this.settleSeconds * 2;
    this.calls.expire(oldest);
    for (const [id, failure] of this.failures) {
      if (failure.second < oldest) {
        this.failures.delete(id);
      }
    }
  }
}

function eventOf({ event }: Failure): CommunicationEvent {
  return event;
}

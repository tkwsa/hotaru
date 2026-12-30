import type { CommunicationEvent } from "./communication-event.ts";
import { type FailureSpread, linkFailures, spreadOf } from "./failure-path.ts";
import { RecentCalls } from "./recent-calls.ts";

/** 判定に使う長さ */
export const WINDOW_SECONDS = 30;

type Failure = { event: CommunicationEvent; second: number };

/** あるサービスが起点になった、直近の失敗 */
export type ServiceFailures = FailureSpread & {
  failureCount: number;
  /** 成功も含めて、このサービスが同じあいだに受けた通信の件数 */
  callCount: number;
  /** 最初の失敗の開始時刻 */
  since: number;
  /** 直近の失敗のトレース */
  traceId: string;
};

/** 起点になったサービスごとの、直近の失敗 */
export type RecentFailures = ReadonlyMap<string, ServiceFailures>;

/**
 * 直近の失敗と、サービスごとの通信の件数。サーバーの無いデモで使う。
 * サーバーは同じことを apps/server/internal/failures で行い、schemas/fixtures/failure-cases.json で両方を確かめる。
 */
export class FailureWindow {
  private readonly failures = new Map<string, Failure>();
  private calls = new RecentCalls();
  private readonly settleSeconds: number;

  /**
   * 呼び出し先の失敗は、呼び出し元の失敗より遅れて届くことがある。届いてすぐの失敗は原因か巻き添えか
   * 決められないので、settleSeconds だけ待ってから数える。古いほうも、片方だけ先に消えないよう同じだけ残す。
   */
  constructor(settleSeconds: number) {
    this.settleSeconds = settleSeconds;
  }

  /** 記録した側とブラウザの時計はずれうるので、開始時刻ではなく届いた時刻で数える */
  add(event: CommunicationEvent, now: number): void {
    const second = Math.floor(now / 1000);
    this.calls.add(event, second);
    if (event.status === "error" && !this.failures.has(event.id)) {
      this.failures.set(event.id, { event, second });
    }
  }

  clear(): void {
    this.failures.clear();
    this.calls = new RecentCalls();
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
    const origins = new Map<string, CommunicationEvent[]>();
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
    const services = new Map<string, ServiceFailures>();
    for (const [service, failures] of origins) {
      services.set(service, {
        ...spreadOf(service, failures, graph),
        failureCount: failures.length,
        callCount: this.calls.count(service, from, to),
        since: failures.reduce(earlier, Number.POSITIVE_INFINITY),
        traceId: failures.at(-1)?.traceId ?? "",
      });
    }
    return services;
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

function earlier(since: number, { startedAt }: CommunicationEvent): number {
  return Math.min(since, startedAt);
}

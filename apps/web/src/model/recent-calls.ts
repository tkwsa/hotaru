import type { CommunicationEvent } from "./communication-event.ts";
import { spanKey } from "./failure-path.ts";

/** ある 1 秒に届いた通信。流量が多くてもメモリを使わないよう、件数と、成功した span だけ残す */
type Second = { counts: Map<string, number>; succeeded: Set<string> };

/** 直近に届いた通信を 1 秒ごとにまとめたもの */
export class RecentCalls {
  private readonly seconds = new Map<number, Second>();

  add(event: CommunicationEvent, second: number): void {
    let arrived = this.seconds.get(second);
    if (arrived === undefined) {
      arrived = { counts: new Map(), succeeded: new Set() };
      this.seconds.set(second, arrived);
    }
    arrived.counts.set(event.target, (arrived.counts.get(event.target) ?? 0) + 1);
    if (event.status === "ok") {
      arrived.succeeded.add(spanKey(event.traceId, event.calleeSpanId || event.spanId));
    }
  }

  /** from 秒（含む）から to 秒（含まない）までに、service が受けた件数 */
  count(service: string, from: number, to: number): number {
    let total = 0;
    for (let second = from; second < to; second++) {
      total += this.seconds.get(second)?.counts.get(service) ?? 0;
    }
    return total;
  }

  /** key は spanKey */
  hasSucceeded(key: string): boolean {
    for (const { succeeded } of this.seconds.values()) {
      if (succeeded.has(key)) {
        return true;
      }
    }
    return false;
  }

  /** oldest 秒より前を捨てる */
  expire(oldest: number): void {
    for (const second of this.seconds.keys()) {
      if (second < oldest) {
        this.seconds.delete(second);
      }
    }
  }
}

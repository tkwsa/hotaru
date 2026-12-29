import type { CommunicationEvent } from "./communication-event.ts";
import { type FailureSpread, spreadOf } from "./failure-path.ts";
import { FailureWindow, type ServiceFailures } from "./failure-window.ts";

/** 失敗が増えているところ。原因は、記録に残っている中でいちばん奥の失敗から選んだ疑い */
export type Incident = FailureSpread & {
  cause: string;
  failureCount: number;
  callCount: number;
  /** 気づいた時点で残っていた、最初の失敗の時刻 */
  since: number;
  /** 直近の失敗のトレース */
  traceId: string;
};

type Threshold = { failures: number; rate: number };
const START: Threshold = { failures: 5, rate: 0.1 };
/** 境目で出たり消えたりしないよう、終わりの条件は緩める */
const END: Threshold = { failures: 3, rate: 0.05 };

function exceeds(found: ServiceFailures | undefined, { failures, rate }: Threshold): boolean {
  if (found === undefined) {
    return false;
  }
  const count = found.failures.length;
  return count >= failures && count >= found.callCount * rate;
}

/** 直近の通信から障害を見つける。届くたびに record、画面に出すときに check を呼ぶ */
export class IncidentDetector {
  private readonly window: FailureWindow;
  private current: { cause: string; since: number } | undefined;
  /** 利用者が閉じた障害。収まるまで出さない */
  private readonly dismissed = new Set<string>();
  private readonly now: () => number;
  readonly record = this.add.bind(this);
  readonly check = this.find.bind(this);

  /** settleSeconds は、呼び出し先の失敗が遅れて届きうる長さ */
  constructor(settleSeconds: number, now: () => number = Date.now) {
    this.window = new FailureWindow(settleSeconds);
    this.now = now;
  }

  private add(event: CommunicationEvent): void {
    this.window.add(event, this.now());
  }

  /** 続いているあいだは、別のサービスの失敗が増えても原因を入れ替えない */
  private find(): Incident | undefined {
    const { services, graph } = this.window.read(this.now());
    for (const cause of this.dismissed) {
      if (!exceeds(services.get(cause), END)) {
        this.dismissed.delete(cause);
      }
    }
    if (this.current === undefined || !exceeds(services.get(this.current.cause), END)) {
      this.current = this.pick(services);
    }
    const found = this.current && services.get(this.current.cause);
    const latest = found?.failures.at(-1);
    if (this.current === undefined || found === undefined || latest === undefined) {
      return undefined;
    }
    return {
      ...this.current,
      ...spreadOf(this.current.cause, found.failures, graph),
      failureCount: found.failures.length,
      callCount: found.callCount,
      traceId: latest.traceId,
    };
  }

  dismiss(): void {
    if (this.current !== undefined) {
      this.dismissed.add(this.current.cause);
      this.current = undefined;
    }
  }

  /** 失敗がいちばん多いサービスを選ぶ */
  private pick(services: ReadonlyMap<string, ServiceFailures>) {
    let picked: { cause: string; since: number } | undefined;
    let most = 0;
    for (const [cause, found] of services) {
      const { failures } = found;
      if (failures.length <= most || this.dismissed.has(cause) || !exceeds(found, START)) {
        continue;
      }
      most = failures.length;
      let since = Number.POSITIVE_INFINITY;
      for (const { startedAt } of failures) {
        since = Math.min(since, startedAt);
      }
      picked = { cause, since };
    }
    return picked;
  }
}

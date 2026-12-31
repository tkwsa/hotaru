import type { RecentFailures, ServiceFailures } from "./service-failures.ts";

/** 失敗が増えているところ。原因は、記録に残っている中でいちばん奥の失敗から選んだ疑い */
export type Incident = ServiceFailures & {
  cause: string;
  /** 気づいた時点で残っていた、最初の失敗の時刻 */
  since: number;
};

type Threshold = { failures: number; rate: number };
const START: Threshold = { failures: 5, rate: 0.1 };
/** 境目で出たり消えたりしないよう、終わりの条件は緩める */
const END: Threshold = { failures: 3, rate: 0.05 };

function exceeds(found: ServiceFailures | undefined, { failures, rate }: Threshold): boolean {
  if (found === undefined) {
    return false;
  }
  return found.failureCount >= failures && found.failureCount >= found.callCount * rate;
}

/** 直近の失敗から障害を見つける。画面に出すときに check を呼ぶ */
export class IncidentDetector {
  private readonly read: () => RecentFailures | undefined;
  private current: { cause: string; since: number } | undefined;
  /** 利用者が閉じた障害。収まるまで出さない */
  private readonly dismissed = new Set<string>();
  readonly check = this.find.bind(this);

  /** read は、直近の失敗がまだ分からないとき undefined を返す。失敗が無いのとは区別する */
  constructor(read: () => RecentFailures | undefined) {
    this.read = read;
  }

  /** 続いているあいだは、別のサービスの失敗が増えても原因を入れ替えない */
  private find(): Incident | undefined {
    const services = this.read();
    if (services === undefined) {
      return undefined;
    }
    for (const cause of this.dismissed) {
      if (!exceeds(services.get(cause), END)) {
        this.dismissed.delete(cause);
      }
    }
    if (this.current === undefined || !exceeds(services.get(this.current.cause), END)) {
      this.current = this.pick(services);
    }
    const found = this.current && services.get(this.current.cause);
    return this.current && found && { ...found, ...this.current };
  }

  dismiss(): void {
    if (this.current !== undefined) {
      this.dismissed.add(this.current.cause);
      this.current = undefined;
    }
  }

  /** 失敗がいちばん多いサービスを選ぶ */
  private pick(services: RecentFailures) {
    let picked: { cause: string; since: number } | undefined;
    let most = 0;
    for (const [cause, found] of services) {
      const { failureCount, since } = found;
      if (failureCount > most && !this.dismissed.has(cause) && exceeds(found, START)) {
        most = failureCount;
        picked = { cause, since };
      }
    }
    return picked;
  }
}

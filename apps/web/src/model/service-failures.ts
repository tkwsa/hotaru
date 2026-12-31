import type { FailureSpread } from "./failure-path.ts";

/** あるサービスが起点になった、直近の失敗 */
export type ServiceFailures = FailureSpread & {
  failureCount: number;
  /** 通信が多すぎて、一部のトレースから件数を見積もったか */
  estimated: boolean;
  /** 成功も含めて、このサービスが同じあいだに受けた通信の件数 */
  callCount: number;
  /** 最初の失敗の開始時刻 */
  since: number;
  /** 直近の失敗のトレース */
  traceId: string;
};

/** 起点になったサービスごとの、直近の失敗 */
export type RecentFailures = ReadonlyMap<string, ServiceFailures>;

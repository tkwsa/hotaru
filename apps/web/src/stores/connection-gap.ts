import { create } from "zustand";
import type { SourceStatus } from "../model/communication-source.ts";

type ConnectionGapState = {
  /** 接続が切れていて、集計に入っていない時間の合計 */
  missedMs: number;
  /** 最後に報告が届いた時刻。供給元は 1 秒ごとに報告する */
  reportedAt: number | undefined;
  /** 切れているあいだだけある。どこから届いていないか */
  missingFrom: number | undefined;
};

export const useConnectionGap = create<ConnectionGapState>()(function initConnectionGap() {
  return { missedMs: 0, reportedAt: undefined, missingFrom: undefined };
});

export function noteReport(): void {
  useConnectionGap.setState({ reportedAt: Date.now() });
}

/**
 * 切れていた時間を足していく。
 * 切れたと分かるのは遅れることがあるので（スリープ中など）、最後の報告から数える。
 * performance.now はスリープ中に止まることがあるので使わない。
 */
export function measureGap(status: SourceStatus): void {
  const { missedMs, reportedAt, missingFrom } = useConnectionGap.getState();
  if (status === "reconnecting" && missingFrom === undefined) {
    useConnectionGap.setState({ missingFrom: reportedAt ?? Date.now() });
  }
  if (status === "open" && missingFrom !== undefined) {
    const gapMs = Math.max(0, Date.now() - missingFrom);
    useConnectionGap.setState({ missedMs: missedMs + gapMs, missingFrom: undefined });
  }
}

/** 秒に丸めると 0 になる分は出さない */
export function selectMissedSeconds(state: ConnectionGapState): number {
  return Math.round(state.missedMs / 1000);
}

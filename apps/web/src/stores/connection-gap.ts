import { create } from "zustand";
import type { SourceStatus } from "../model/communication-source.ts";

type ConnectionGapState = {
  /** 接続が切れていて、集計に入っていない時間の合計 */
  missedMs: number;
  /** ここまでの時間は、集計か missedMs のどちらかに入っている */
  countedTo: number;
  isMissing: boolean;
};

export const useConnectionGap = create<ConnectionGapState>()(function initConnectionGap() {
  return { missedMs: 0, countedTo: Date.now(), isMissing: false };
});

/** 報告が届いた。供給元は 1 秒ごとに報告する */
export function noteReport(): void {
  useConnectionGap.setState({ countedTo: Date.now() });
}

/**
 * 切れていた時間を足していく。
 * 切れたと分かるのは遅れることがあるので（スリープ中など）、最後の報告から数える。
 * performance.now はスリープ中に止まることがあるので使わない。
 */
export function measureGap(status: SourceStatus): void {
  const { missedMs, countedTo, isMissing } = useConnectionGap.getState();
  if (status === "reconnecting") {
    useConnectionGap.setState({ isMissing: true });
  }
  if (status === "open" && isMissing) {
    const now = Date.now();
    const gapMs = Math.max(0, now - countedTo);
    // 次の報告が届く前にまた切れても、同じ時間を二度数えない
    useConnectionGap.setState({ missedMs: missedMs + gapMs, countedTo: now, isMissing: false });
  }
}

/** 秒に丸めると 0 になる分は出さない */
export function selectMissedSeconds(state: ConnectionGapState): number {
  return Math.round(state.missedMs / 1000);
}

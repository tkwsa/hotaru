/** ライブから過去に入るとき、再生できる終わりからこれだけ手前に置く。ちょうど終わりだと、すぐライブに戻る */
const ENTRY_MARGIN_MS = 1000;

/**
 * 選んだ時刻から、再生を始める時刻を決める。undefined ならライブを見せる。
 * ライブを見ているときは、直近のまだ再生できない時刻を選んでも、再生できるいちばん新しい時刻に入る。
 * そうしないと、矢印キーで少しずつ戻る操作では過去に入れない。
 */
export function seekTarget(time: number, isLive: boolean, settledTo: number): number | undefined {
  if (isLive) {
    return Math.round(Math.min(time, settledTo - ENTRY_MARGIN_MS));
  }
  return time >= settledTo ? undefined : Math.round(time);
}

/**
 * 再生できる終わりにここまで近づいたら、追いついたとみなす。終わりは再生中も進み続け、取り出しは
 * その後を追うので、ちょうど終わりに着くことはない。
 */
const CAUGHT_UP_MS = 2000;
/** ライブから過去に入るときの、再生できる終わりからの距離。近すぎると、すぐライブに戻る */
const ENTRY_MARGIN_MS = 5000;

/** 過去の再生が今に追いついたか */
export function hasCaughtUp(position: number, settledTo: number): boolean {
  return position >= settledTo - CAUGHT_UP_MS;
}

/**
 * 選んだ時刻から、再生を始める時刻を決める。undefined ならライブを見せる。
 * ライブを見ているときは、直近のまだ再生できない時刻を選んでも、再生できるいちばん新しい時刻に入る。
 * そうしないと、矢印キーで少しずつ戻る操作では過去に入れない。
 */
export function seekTarget(time: number, isLive: boolean, settledTo: number): number | undefined {
  if (isLive) {
    return Math.round(Math.min(time, settledTo - ENTRY_MARGIN_MS));
  }
  return hasCaughtUp(time, settledTo) ? undefined : Math.round(time);
}

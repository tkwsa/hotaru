import { useMemo } from "react";
import { type Grouping, replayBetweenHosts } from "../../model/grouping.ts";
import type { Replay } from "../../model/replay.ts";

/** 再生を、今のグラフのまとめ方に合わせる */
export function useGroupedReplay(
  replay: Replay | undefined,
  grouping: Grouping,
): Replay | undefined {
  return useMemo(
    function regroup() {
      return grouping === "host" && replay !== undefined ? replayBetweenHosts(replay) : replay;
    },
    [replay, grouping],
  );
}

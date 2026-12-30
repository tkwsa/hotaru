import { useEffect } from "react";
import type { NodeKinds } from "../../model/node-kind.ts";
import type { Replay, ReplayStep } from "../../model/replay.ts";
import { recordKinds, selectKinds, useNodeKinds } from "../../stores/node-kinds.ts";

/**
 * 再生しているトレースからも種類を覚える。サーバーが再起動するとグラフと種類は空に戻るが、
 * 再生が通るサービスは足し直されるので、種類が置き換わるたびに覚え直す。
 */
export function useReplayKinds(replay: Replay | undefined): void {
  const kinds = useNodeKinds(selectKinds);
  useEffect(
    function recordReplayed() {
      const { steps = [] } = replay ?? {};
      if (steps.some(isMissingIn.bind(undefined, kinds))) {
        steps.forEach(recordStep);
      }
    },
    [replay, kinds],
  );
}

function isMissingIn(kinds: NodeKinds, { event }: ReplayStep): boolean {
  return !kinds.has(event.source) || !kinds.has(event.target);
}

function recordStep({ event }: ReplayStep): void {
  recordKinds(event);
}

import { useEffect, useState } from "react";
import { createReplay, type Replay } from "../../model/replay.ts";
import type { TraceTimeline } from "../../model/trace-timeline.ts";

export type ReplayControl = {
  replay: Replay | undefined;
  start: (timeline: TraceTimeline) => void;
  stop: () => void;
};

/** 開いているトレースの再生。最後の光の玉が着いたら自分で終わる */
export function useReplay(): ReplayControl {
  const [replay, setReplay] = useState<Replay>();
  useEffect(
    function stopAtEnd() {
      if (replay === undefined) {
        return;
      }
      const remainingMs = replay.startedAt + replay.durationMs - performance.now();
      const timer = setTimeout(setReplay, remainingMs, undefined);
      return function cancelStop() {
        clearTimeout(timer);
      };
    },
    [replay],
  );

  function start(timeline: TraceTimeline): void {
    setReplay(createReplay(timeline, performance.now()));
  }
  function stop(): void {
    setReplay(undefined);
  }
  return { replay, start, stop };
}

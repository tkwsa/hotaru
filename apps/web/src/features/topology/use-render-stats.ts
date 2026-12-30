import { useEffect, useState } from "react";
import type { RenderStats } from "../../engine/render-stats.ts";
import type { TopologyRenderer } from "../../engine/renderer.ts";

const STATS_INTERVAL_MS = 500;

/** enabled のあいだ、フレームレートと光の玉の数を一定間隔で読む（`?stats`） */
export function useRenderStats(
  renderer: TopologyRenderer | undefined,
  enabled: boolean,
): RenderStats | undefined {
  const [stats, setStats] = useState<RenderStats>();
  useEffect(
    function pollStats() {
      if (renderer === undefined || !enabled) {
        return;
      }
      const timer = setInterval(function readStats() {
        setStats(renderer.stats());
      }, STATS_INTERVAL_MS);
      return function stopPolling() {
        clearInterval(timer);
      };
    },
    [renderer, enabled],
  );
  return stats;
}

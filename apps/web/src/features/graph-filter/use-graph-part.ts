import { useCallback, useEffect, useRef } from "react";
import { failingPart, type GraphFilter, isSamePart, nearbyPart } from "../../model/graph-filter.ts";
import type { GraphPart } from "../../model/highlight.ts";
import type { RouteTotals } from "../../model/traffic-window.ts";
import { selectJumps, useCommunicationStats } from "../../stores/communication-stats.ts";
import { recenter, selectFilter, useGraphFilter } from "../../stores/graph-filter.ts";
import { useRecentTraffic } from "../../stores/recent-traffic.ts";
import { shownGraph } from "../../stores/shown-graph.ts";
import { usePolled } from "../traces/use-polled.ts";

export type ShownPart = {
  part: GraphPart;
  /** グラフにあるノードのうち、絞り込みに残った数 */
  shown: number;
  total: number;
};

/** 左上の「直近」と同じ集計。過去を見ているあいだは、再生した分 */
function readRoutes(): readonly RouteTotals[] | undefined {
  const { past } = useCommunicationStats.getState();
  return past === undefined ? useRecentTraffic.getState().recent?.routes : [...past.values()];
}

function readPart(filter: GraphFilter): ShownPart | undefined {
  if (filter.kind === "all") {
    return undefined;
  }
  const graph = shownGraph();
  const routes = filter.kind === "failing" ? readRoutes() : [];
  if (routes === undefined) {
    return undefined;
  }
  const part =
    filter.kind === "failing" ? failingPart(routes) : nearbyPart(graph.edges, filter.center);
  let shown = 0;
  let total = 0;
  for (const { id } of graph.nodes) {
    total += 1;
    shown += part.nodes.has(id) ? 1 : 0;
  }
  return { part, shown, total };
}

/** 絞り込みに残ったもの。絞り込んでいないか、直近の集計がまだ無ければ undefined */
export function useGraphPart(pickedId: string | undefined): ShownPart | undefined {
  const filter = useGraphFilter(selectFilter);
  const jumps = useCommunicationStats(selectJumps);
  const last = useRef<{ jumps: number; value: ShownPart | undefined }>(undefined);
  const read = useCallback(
    function read(): ShownPart | undefined {
      const next = readPart(filter);
      const known = last.current;
      // 中身が同じなら前の値を返し、線を毎秒描き直さないようにする。時刻を変えたら、待たずに読み直す
      if (
        known?.jumps === jumps &&
        next?.total === known.value?.total &&
        next?.shown === known.value?.shown &&
        isSamePart(next?.part, known.value?.part)
      ) {
        return known.value;
      }
      last.current = { jumps, value: next };
      return next;
    },
    [filter, jumps],
  );
  const shown = usePolled(read, filter.kind === "all");
  useEffect(
    function followPicked() {
      if (pickedId !== undefined) {
        recenter(pickedId);
      }
    },
    [pickedId],
  );
  return filter.kind === "all" ? undefined : shown;
}

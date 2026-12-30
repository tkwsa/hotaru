import { useCallback, useEffect, useRef } from "react";
import { failingPart, type GraphFilter, isSamePart, nearbyPart } from "../../model/graph-filter.ts";
import type { Grouping } from "../../model/grouping.ts";
import type { GraphPart } from "../../model/highlight.ts";
import type { RouteTotals } from "../../model/traffic-window.ts";
import { useCommunicationStats } from "../../stores/communication-stats.ts";
import { recenter, selectFilter, useGraphFilter } from "../../stores/graph-filter.ts";
import { knownTopology } from "../../stores/known-topology.ts";
import { useRecentTraffic } from "../../stores/recent-traffic.ts";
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

function readPart(filter: GraphFilter, grouping: Grouping): ShownPart | undefined {
  if (filter.kind === "all") {
    return undefined;
  }
  const topology = knownTopology(grouping);
  const routes = filter.kind === "failing" ? readRoutes() : [];
  if (routes === undefined) {
    return undefined;
  }
  const part =
    filter.kind === "failing" ? failingPart(routes) : nearbyPart(topology, filter.center);
  const shown = topology.nodes.filter(function isShown({ id }) {
    return part.nodes.has(id);
  });
  return { part, shown: shown.length, total: topology.nodes.length };
}

/** 絞り込みに残ったもの。絞り込んでいないか、直近の集計がまだ無ければ undefined */
export function useGraphPart(
  grouping: Grouping,
  pickedId: string | undefined,
): ShownPart | undefined {
  const filter = useGraphFilter(selectFilter);
  const last = useRef<ShownPart>(undefined);
  const read = useCallback(
    function read(): ShownPart | undefined {
      const next = readPart(filter, grouping);
      const isSame =
        next?.total === last.current?.total && isSamePart(next?.part, last.current?.part);
      // 中身が同じなら前の値を返し、線を毎秒描き直さないようにする
      if (!isSame) {
        last.current = next;
      }
      return last.current;
    },
    [filter, grouping],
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

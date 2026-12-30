import { useMemo } from "react";
import { withFilter } from "../../model/graph-filter.ts";
import type { Highlight } from "../../model/highlight.ts";
import { type ShownPart, useGraphPart } from "./use-graph-part.ts";

type FilteredGraph = {
  shown: ShownPart | undefined;
  /** highlight に絞り込みを重ねたもの */
  filtered: Highlight | undefined;
};

export function useFilteredGraph(
  pickedId: string | undefined,
  highlight: Highlight | undefined,
): FilteredGraph {
  const shown = useGraphPart(pickedId);
  const filtered = useMemo(
    function filterGraph() {
      return withFilter(highlight, shown?.part);
    },
    [highlight, shown],
  );
  return { shown, filtered };
}

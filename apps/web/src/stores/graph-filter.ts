import { create } from "zustand";
import type { GraphFilter } from "../model/graph-filter.ts";

type GraphFilterState = {
  filter: GraphFilter;
  setFilter: (filter: GraphFilter) => void;
};

export const useGraphFilter = create<GraphFilterState>()(function initGraphFilter(set) {
  return {
    filter: { kind: "all" },
    setFilter(filter) {
      set({ filter });
    },
  };
});

export function selectFilter(state: GraphFilterState): GraphFilter {
  return state.filter;
}

/** 周辺に絞っているあいだに別のものを選んだら、その周辺に移る */
export function recenter(center: string): void {
  const { filter, setFilter } = useGraphFilter.getState();
  if (filter.kind === "nearby" && filter.center !== center) {
    setFilter({ kind: "nearby", center });
  }
}

export function clearFilter(): void {
  useGraphFilter.getState().setFilter({ kind: "all" });
}

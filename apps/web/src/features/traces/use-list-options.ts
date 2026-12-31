import { useState } from "react";
import type { Selection } from "../../model/selection.ts";
import { MAX_LISTED_TRACES } from "../../model/trace-summary.ts";

const PAGE_SIZE = 10;
const DEFAULTS = { errorsOnly: false, minutes: 0, limit: PAGE_SIZE };

/** minutes が 0 なら、期間で絞らない */
export type ListOptions = typeof DEFAULTS;

export type ListControl = {
  options: ListOptions;
  /** 条件を変える。件数は最初に戻す */
  narrow: (change: Partial<Omit<ListOptions, "limit">>) => void;
  showMore: () => void;
};

/** トレースの一覧の条件。トレースを開いて戻っても残し、別のものを選んだら最初に戻す */
export function useListOptions(selection: Selection | undefined): ListControl {
  const [kept, setKept] = useState<{ selection: Selection | undefined; options: ListOptions }>();
  const options = kept?.selection === selection && kept !== undefined ? kept.options : DEFAULTS;

  return {
    options,
    narrow(change) {
      setKept({ selection, options: { ...options, limit: PAGE_SIZE, ...change } });
    },
    showMore() {
      const limit = Math.min(options.limit * 2, MAX_LISTED_TRACES);
      setKept({ selection, options: { ...options, limit } });
    },
  };
}

import { useEffect, useState } from "react";
import type { FetchTraces, TraceFilter, TraceListing } from "../../model/trace-summary.ts";

/** サーバーは毎回履歴を全部読むので、間をあける */
const POLL_INTERVAL_MS = 5000;

export type LoadedTraces = {
  /** まだ読めていなければ undefined。読み直しに失敗したあとは、最後に読めたもの */
  listing: TraceListing | undefined;
  hasFailed: boolean;
};

type Loaded = { filter: TraceFilter; limit: number; listing: TraceListing };

/**
 * 履歴からトレースの一覧を読み、定期的に読み直す。filter は useMemo で固定して渡す。
 * サーバーが履歴を残さない設定なら 1 回でやめる。
 * paused のあいだは最後に読んだものを返す。条件か件数が変わったときだけは読む。
 */
export function useTraceList(
  fetchTraces: FetchTraces,
  filter: TraceFilter,
  limit: number,
  paused: boolean,
): LoadedTraces {
  const [loaded, setLoaded] = useState<Loaded>();
  const [failedFilter, setFailedFilter] = useState<TraceFilter>();
  const isCurrent = loaded?.filter === filter && loaded.limit === limit;
  const isIdle = paused && isCurrent;
  useEffect(
    function followTraces() {
      if (isIdle) {
        return;
      }
      const controller = new AbortController();
      let timer: ReturnType<typeof setTimeout> | undefined;
      async function load(): Promise<void> {
        let isEnabled = true;
        try {
          const listing = await fetchTraces(filter, limit, controller.signal);
          if (controller.signal.aborted) {
            return;
          }
          isEnabled = listing.enabled;
          setLoaded({ filter, limit, listing });
          setFailedFilter(undefined);
        } catch (error) {
          if (controller.signal.aborted) {
            return;
          }
          console.warn("Could not list the traces", error);
          setFailedFilter(filter);
        }
        if (isEnabled) {
          timer = setTimeout(load, POLL_INTERVAL_MS);
        }
      }
      void load();
      return function stopFollowing() {
        controller.abort();
        clearTimeout(timer);
      };
    },
    [fetchTraces, filter, limit, isIdle],
  );
  // 条件を変えた直後に、前の条件の結果を出さない
  const listing = loaded?.filter === filter ? loaded.listing : undefined;
  return { listing, hasFailed: failedFilter === filter };
}

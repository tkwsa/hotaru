import { endsOf } from "./grouping.ts";
import type { Selection } from "./selection.ts";
import type { TraceTimeline } from "./trace-timeline.ts";

/**
 * トレースの失敗のうち、選んだサービスかホストが受けた通信、または選んだ経路で起きた件数。
 * 選んだものが正常でも、同じトレースの別の場所が失敗していることがあるので分けて数える。
 * 省略した通信に失敗がある（かもしれない）ときは、どこで起きたか分からないので undefined。
 */
export function countOwnErrors(
  selection: Selection,
  { events, errorCount, isCountCapped }: TraceTimeline,
): number | undefined {
  let known = 0;
  let own = 0;
  for (const event of events) {
    if (event.status === "error") {
      known += 1;
      const { source, target } = endsOf(event, selection.kind === "host" ? "host" : "service");
      const isOwn =
        selection.kind === "edge"
          ? selection.source === source && selection.target === target
          : selection.id === target;
      own += isOwn ? 1 : 0;
    }
  }
  return known === errorCount && !isCountCapped ? own : undefined;
}

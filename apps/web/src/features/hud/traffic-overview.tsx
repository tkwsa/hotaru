import { type CallCounts, sumCalls } from "../../model/sum-traffic.ts";
import { selectPast, useCommunicationStats } from "../../stores/communication-stats.ts";
import { useMessages } from "../../stores/locale.ts";
import { selectRecent, useRecentTraffic } from "../../stores/recent-traffic.ts";

/** 全体の件数と失敗の割合。過去を見ているあいだは、再生した分だけを出す */
export function TrafficOverview() {
  const t = useMessages().traffic;
  const past = useCommunicationStats(selectPast);
  const recent = useRecentTraffic(selectRecent);

  function describe({ count, errorCount }: CallCounts): string {
    return count === 0 ? t.noCalls : t.overview(errorCount, count);
  }

  if (past !== undefined) {
    return (
      <p className="hud-traffic">
        {t.played}: {describe(sumCalls(past.values()))}
      </p>
    );
  }
  if (recent === undefined) {
    return null;
  }
  const total = sumCalls(recent.routes);
  return (
    <p className="hud-traffic">
      {t.recent(recent.seconds)}: {describe(total)}
      {total.count > 0 && ` / ${t.perSecond(total.count / recent.seconds)}`}
    </p>
  );
}

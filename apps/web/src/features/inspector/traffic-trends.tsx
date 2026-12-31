import { latencyOf } from "../../model/latency.ts";
import type { TopologyEdge } from "../../model/topology.ts";
import type { TrafficSpan } from "../../model/traffic-history.ts";
import { selectIsPast, useCommunicationStats } from "../../stores/communication-stats.ts";
import { selectLocale, useLocale, useMessages } from "../../stores/locale.ts";
import { useTrafficHistory } from "../../stores/traffic-history.ts";
import { formatLatency } from "./format-traffic.ts";
import { SlowNote } from "./slow-note.tsx";
import { TrendChart } from "./trend-chart.tsx";

/** 棒の高さにする値。出せない区間は undefined */
type TrendValue = number | undefined;

function countIn({ summary }: TrafficSpan): TrendValue {
  return summary?.count;
}

function errorRateIn({ summary }: TrafficSpan): TrendValue {
  return summary && summary.count > 0 ? summary.errorCount / summary.count : undefined;
}

function p95In({ summary }: TrafficSpan): TrendValue {
  return summary && latencyOf(summary, 95);
}

function formatRate(rate: number): string {
  return `${(rate * 100).toFixed(1)}%`;
}

function lacksP95(span: TrafficSpan): boolean {
  return (countIn(span) ?? 0) > 0 && p95In(span) === undefined;
}

type TrafficTrendsProps = { ends: Partial<TopologyEdge> };

/** 今の通信の記録なので、過去を見ているあいだは出さない。毎フレーム描き直されるので、集計もしない */
export function TrafficTrends({ ends }: TrafficTrendsProps) {
  if (useCommunicationStats(selectIsPast)) {
    return null;
  }
  return (
    <>
      <SlowNote ends={ends} />
      <LiveTrends ends={ends} />
    </>
  );
}

/** 直近 10 分の件数・エラー率・p95 */
function LiveTrends({ ends }: TrafficTrendsProps) {
  const t = useMessages().trends;
  const locale = useLocale(selectLocale);
  const spans = useTrafficHistory(ends);

  function formatCount(count: number): string {
    return count.toLocaleString(locale);
  }

  return (
    <figure className="trends">
      <figcaption>{t.title}</figcaption>
      <TrendChart label={t.count} spans={spans} pick={countIn} format={formatCount} />
      <TrendChart
        label={t.errorRate}
        spans={spans}
        pick={errorRateIn}
        format={formatRate}
        isError
      />
      <TrendChart
        label="p95"
        spans={spans}
        pick={p95In}
        format={formatLatency}
        unknown={t.tooFew}
      />
      <p className="trend-scale">
        <span>{t.start}</span>
        <span>{t.now}</span>
      </p>
      {spans.slice(0, -1).some(lacksP95) && <p className="trend-note">{t.lacksP95}</p>}
    </figure>
  );
}

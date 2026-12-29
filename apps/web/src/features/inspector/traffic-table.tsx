import type { TrafficSummary } from "../../model/traffic-summary.ts";
import { selectLocale, useLocale, useMessages } from "../../stores/locale.ts";

/** 件数・エラー率・レイテンシの表。まだ通信が無ければその旨を出す */
export function TrafficTable({ summary }: { summary: TrafficSummary }) {
  const t = useMessages();
  const locale = useLocale(selectLocale);
  if (summary.count === 0) {
    return <p className="detail-empty">{t.detail.noTraffic}</p>;
  }
  const errorRate = (summary.errorCount / summary.count) * 100;
  const averageMs = summary.totalDurationMs / summary.count;
  return (
    <dl className="detail-list">
      <dt>{t.detail.count}</dt>
      <dd>{summary.count.toLocaleString(locale)}</dd>
      <dt>{t.detail.errorRate}</dt>
      <dd className={summary.errorCount > 0 ? "detail-error" : undefined}>
        {errorRate.toFixed(1)}% ({t.detail.errorCount(summary.errorCount)})
      </dd>
      <dt>{t.detail.averageLatency}</dt>
      <dd>{averageMs.toFixed(1)} ms</dd>
      <dt>{t.detail.maxLatency}</dt>
      <dd>{summary.maxDurationMs.toFixed(0)} ms</dd>
    </dl>
  );
}

export function PeerList({ label, peers }: { label: string; peers: readonly string[] }) {
  if (peers.length === 0) {
    return null;
  }
  return (
    <p className="detail-peers">
      {label}: {peers.join(", ")}
    </p>
  );
}

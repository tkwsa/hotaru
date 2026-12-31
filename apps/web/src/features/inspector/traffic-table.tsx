import type { TopologyEdge } from "../../model/topology.ts";
import type { TrafficSummary } from "../../model/traffic-summary.ts";
import { selectLocale, useLocale, useMessages } from "../../stores/locale.ts";
import { formatAverage, formatErrorRate, formatMax, formatPercentile } from "./format-traffic.ts";
import { type Period, usePeriods } from "./use-periods.ts";

const PERCENTILES = [50, 95, 99] as const;

type TrafficTableProps = {
  /** ends に合う通信の、足し込んだ集計 */
  total: TrafficSummary;
  ends: Partial<TopologyEdge>;
};

/** 件数・エラー率・レイテンシを、期間ごとの列に並べた表。まだ通信が無ければその旨を出す */
export function TrafficTable({ total, ends }: TrafficTableProps) {
  const t = useMessages();
  const locale = useLocale(selectLocale);
  const periods = usePeriods(total, ends);
  if (total.count === 0) {
    return <p className="detail-empty">{t.detail.noTraffic}</p>;
  }

  function renderRow(label: string, format: (summary: TrafficSummary) => string, isError = false) {
    return (
      <tr key={label}>
        <th scope="row">{label}</th>
        {periods.map(function renderCell({ label: period, summary }: Period) {
          const hasError = isError && summary.errorCount > 0;
          return (
            <td key={period} className={hasError ? "detail-error" : undefined}>
              {format(summary)}
            </td>
          );
        })}
      </tr>
    );
  }

  return (
    <table className="traffic-table">
      <thead>
        <tr>
          <td />
          {periods.map(function renderHeading({ label }) {
            return (
              <th key={label} scope="col">
                {label}
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody>
        {renderRow(t.traffic.count, function formatCount({ count }) {
          return count.toLocaleString(locale);
        })}
        {renderRow(
          t.traffic.errors,
          function formatErrors({ errorCount }) {
            return errorCount.toLocaleString(locale);
          },
          true,
        )}
        {renderRow(t.traffic.errorRate, formatErrorRate, true)}
        {renderRow(t.traffic.averageLatency, formatAverage)}
        {PERCENTILES.map(function renderPercentile(percent) {
          return renderRow(t.traffic.percentile(percent), function format(summary) {
            return formatPercentile(summary, percent, t.traffic.tooFew);
          });
        })}
        {renderRow(t.traffic.maxLatency, formatMax)}
      </tbody>
    </table>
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

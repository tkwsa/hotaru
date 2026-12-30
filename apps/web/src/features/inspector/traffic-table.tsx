import type { TopologyEdge } from "../../model/topology.ts";
import type { TrafficSummary } from "../../model/traffic-summary.ts";
import { selectLocale, useLocale, useMessages } from "../../stores/locale.ts";
import { type Period, usePeriods } from "./use-periods.ts";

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
      <tr>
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
        {renderRow(t.traffic.maxLatency, formatMax)}
      </tbody>
    </table>
  );
}

/** 割合や平均は、通信が無ければ 0 ではなく「無い」と出す */
const NONE = "–";

function formatErrorRate({ count, errorCount }: TrafficSummary): string {
  return count === 0 ? NONE : `${((errorCount / count) * 100).toFixed(1)}%`;
}

function formatAverage({ count, totalDurationMs }: TrafficSummary): string {
  return count === 0 ? NONE : `${(totalDurationMs / count).toFixed(1)} ms`;
}

function formatMax({ count, maxDurationMs }: TrafficSummary): string {
  return count === 0 ? NONE : `${maxDurationMs.toFixed(0)} ms`;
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

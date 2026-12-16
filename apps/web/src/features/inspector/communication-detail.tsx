import { useMemo } from "react";
import type { Selection } from "../../model/selection.ts";
import { edgeKey } from "../../model/topology.ts";
import {
  summarizeNode,
  type TrafficSummary,
  useCommunicationStats,
} from "../../stores/communication-stats.ts";
import { useLocale, useMessages } from "../../stores/locale.ts";

type CommunicationDetailProps = {
  selection: Selection;
  onClose: () => void;
};

/** 選択したサービスまたは通信経路の、これまでの通信の集計を表示する。 */
export function CommunicationDetail({ selection, onClose }: CommunicationDetailProps) {
  const t = useMessages();
  const title =
    selection.kind === "node" ? selection.id : `${selection.source} → ${selection.target}`;

  return (
    <aside className="detail" aria-label={t.detail.label}>
      <header className="detail-header">
        <h2>{title}</h2>
        <button
          type="button"
          className="detail-close"
          onClick={onClose}
          aria-label={t.detail.close}
        >
          ×
        </button>
      </header>
      {selection.kind === "node" ? (
        <NodeDetail nodeId={selection.id} />
      ) : (
        <EdgeDetail source={selection.source} target={selection.target} />
      )}
    </aside>
  );
}

function NodeDetail({ nodeId }: { nodeId: string }) {
  const t = useMessages();
  const edges = useCommunicationStats((state) => state.edges);
  const stats = useMemo(() => summarizeNode(edges.values(), nodeId), [edges, nodeId]);
  return (
    <>
      <section>
        <h3>{t.detail.incoming}</h3>
        <TrafficTable summary={stats.incoming} />
        <PeerList label={t.detail.callers} peers={stats.callers} />
      </section>
      <section>
        <h3>{t.detail.outgoing}</h3>
        <TrafficTable summary={stats.outgoing} />
        <PeerList label={t.detail.callees} peers={stats.callees} />
      </section>
    </>
  );
}

function EdgeDetail({ source, target }: { source: string; target: string }) {
  const t = useMessages();
  // 経路ごとの集計は更新された経路だけ作り直されるので、選択中の経路以外の通信では再描画しない
  const stats = useCommunicationStats((state) => state.edges.get(edgeKey(source, target)));
  if (stats === undefined) return <p className="detail-empty">{t.detail.noTraffic}</p>;
  return (
    <section>
      <TrafficTable summary={stats} />
      <dl className="detail-list">
        <dt>{t.detail.protocol}</dt>
        <dd>{stats.protocol}</dd>
        <dt>{t.detail.lastOperation}</dt>
        <dd>{stats.lastOperation}</dd>
      </dl>
    </section>
  );
}

function TrafficTable({ summary }: { summary: TrafficSummary }) {
  const t = useMessages();
  const locale = useLocale((state) => state.locale);
  if (summary.count === 0) return <p className="detail-empty">{t.detail.noTraffic}</p>;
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

function PeerList({ label, peers }: { label: string; peers: readonly string[] }) {
  if (peers.length === 0) return null;
  return (
    <p className="detail-peers">
      {label}: {peers.join(", ")}
    </p>
  );
}

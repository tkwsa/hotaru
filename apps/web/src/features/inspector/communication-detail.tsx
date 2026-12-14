import { useMemo } from "react";
import type { Selection } from "../../model/selection.ts";
import { edgeKey } from "../../model/topology.ts";
import {
  summarizeNode,
  type TrafficSummary,
  useCommunicationStats,
} from "../../stores/communication-stats.ts";

type CommunicationDetailProps = {
  selection: Selection;
  onClose: () => void;
};

/** 選択したサービスまたは通信経路の、これまでの通信の集計を表示する。 */
export function CommunicationDetail({ selection, onClose }: CommunicationDetailProps) {
  const title =
    selection.kind === "node" ? selection.id : `${selection.source} → ${selection.target}`;

  return (
    <aside className="detail" aria-label="通信の詳細">
      <header className="detail-header">
        <h2>{title}</h2>
        <button type="button" className="detail-close" onClick={onClose} aria-label="閉じる">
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
  const edges = useCommunicationStats((state) => state.edges);
  const stats = useMemo(() => summarizeNode(edges.values(), nodeId), [edges, nodeId]);
  return (
    <>
      <section>
        <h3>受信</h3>
        <TrafficTable summary={stats.incoming} />
        <PeerList label="呼び出し元" peers={stats.callers} />
      </section>
      <section>
        <h3>送信</h3>
        <TrafficTable summary={stats.outgoing} />
        <PeerList label="呼び出し先" peers={stats.callees} />
      </section>
    </>
  );
}

function EdgeDetail({ source, target }: { source: string; target: string }) {
  // 経路ごとの集計は更新された経路だけ作り直されるので、選択中の経路以外の通信では再描画しない
  const stats = useCommunicationStats((state) => state.edges.get(edgeKey(source, target)));
  if (stats === undefined) return <p className="detail-empty">まだ通信がない</p>;
  return (
    <section>
      <TrafficTable summary={stats} />
      <dl className="detail-list">
        <dt>プロトコル</dt>
        <dd>{stats.protocol}</dd>
        <dt>直近の操作</dt>
        <dd>{stats.lastOperation}</dd>
      </dl>
    </section>
  );
}

function TrafficTable({ summary }: { summary: TrafficSummary }) {
  if (summary.count === 0) return <p className="detail-empty">まだ通信がない</p>;
  const errorRate = (summary.errorCount / summary.count) * 100;
  const averageMs = summary.totalDurationMs / summary.count;
  return (
    <dl className="detail-list">
      <dt>件数</dt>
      <dd>{summary.count.toLocaleString()}</dd>
      <dt>エラー率</dt>
      <dd className={summary.errorCount > 0 ? "detail-error" : undefined}>
        {errorRate.toFixed(1)}% ({summary.errorCount.toLocaleString()} 件)
      </dd>
      <dt>平均レイテンシ</dt>
      <dd>{averageMs.toFixed(1)} ms</dd>
      <dt>最大レイテンシ</dt>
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

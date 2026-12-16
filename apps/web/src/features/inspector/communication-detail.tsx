import { useMemo } from "react";
import type { Selection } from "../../model/selection.ts";
import { edgeKey } from "../../model/topology.ts";
import { summarizeNode } from "../../model/traffic-stats.ts";
import { selectEdges, useCommunicationStats } from "../../stores/communication-stats.ts";
import { useMessages } from "../../stores/locale.ts";
import { PeerList, TrafficTable } from "./traffic-table.tsx";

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
  const edges = useCommunicationStats(selectEdges);
  const stats = useMemo(
    function summarize() {
      return summarizeNode(edges.values(), nodeId);
    },
    [edges, nodeId],
  );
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
  const key = edgeKey(source, target);
  const stats = useCommunicationStats(function selectEdge(state) {
    return state.edges.get(key);
  });
  if (stats === undefined) {
    return <p className="detail-empty">{t.detail.noTraffic}</p>;
  }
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

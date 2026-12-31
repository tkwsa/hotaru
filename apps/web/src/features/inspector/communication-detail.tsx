import { useMemo } from "react";
import type { Selection } from "../../model/selection.ts";
import { edgeKey } from "../../model/topology.ts";
import { summarizeNode } from "../../model/traffic-stats.ts";
import {
  selectEdges,
  selectIsPast,
  useCommunicationStats,
} from "../../stores/communication-stats.ts";
import { selectMissedSeconds, useConnectionGap } from "../../stores/connection-gap.ts";
import { useMessages } from "../../stores/locale.ts";
import { selectKinds, useNodeKinds } from "../../stores/node-kinds.ts";
import { HostDetail } from "./host-detail.tsx";
import { PlaceTable } from "./place-table.tsx";
import { PeerList, TrafficTable } from "./traffic-table.tsx";
import { TrafficTrends } from "./traffic-trends.tsx";

/** 選択したサービス・通信経路・ホストの、通信の集計を表示する。 */
export function CommunicationDetail({ selection }: { selection: Selection }) {
  return (
    <>
      <SelectionDetail selection={selection} />
      <MissedNote />
    </>
  );
}

/** 接続が切れていて、集計に入っていない時間。過去の再生はサーバーの履歴から読むので、関係しない */
function MissedNote() {
  const t = useMessages().traffic;
  const isPast = useCommunicationStats(selectIsPast);
  const seconds = useConnectionGap(selectMissedSeconds);
  return seconds > 0 && !isPast ? <p className="detail-note">{t.missed(seconds)}</p> : null;
}

function SelectionDetail({ selection }: { selection: Selection }) {
  if (selection.kind === "node") {
    return <NodeDetail nodeId={selection.id} />;
  }
  if (selection.kind === "host") {
    return <HostDetail host={selection.id} />;
  }
  return <EdgeDetail source={selection.source} target={selection.target} />;
}

function NodeDetail({ nodeId }: { nodeId: string }) {
  const t = useMessages();
  const kind = useNodeKinds(selectKinds).get(nodeId);
  const edges = useCommunicationStats(selectEdges);
  const stats = useMemo(
    function summarize() {
      return summarizeNode(edges.values(), nodeId);
    },
    [edges, nodeId],
  );
  return (
    <>
      {kind !== undefined && <p className="detail-kind">{t.kinds[kind]}</p>}
      <section>
        <h3>{t.detail.incoming}</h3>
        <TrafficTable total={stats.incoming} ends={{ target: nodeId }} />
        {stats.incoming.count > 0 && <TrafficTrends ends={{ target: nodeId }} />}
        <PeerList label={t.detail.callers} peers={stats.callers} />
      </section>
      <PlaceTable places={stats.places} />
      <section>
        <h3>{t.detail.outgoing}</h3>
        <TrafficTable total={stats.outgoing} ends={{ source: nodeId }} />
        {stats.outgoing.count > 0 && <TrafficTrends ends={{ source: nodeId }} />}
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
    return selectEdges(state).get(key);
  });
  if (stats === undefined) {
    return <p className="detail-empty">{t.detail.noTraffic}</p>;
  }
  return (
    <section>
      <TrafficTable total={stats} ends={{ source, target }} />
      <TrafficTrends ends={{ source, target }} />
      <dl className="detail-list">
        <dt>{t.detail.protocol}</dt>
        <dd>{stats.protocol}</dd>
        <dt>{t.detail.lastOperation}</dt>
        <dd>{stats.lastOperation}</dd>
      </dl>
    </section>
  );
}

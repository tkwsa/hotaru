import { useEffect, useState } from "react";
import { STATUS_COLORS } from "./engine/status-colors.ts";
import { CommunicationDetail } from "./features/inspector/communication-detail.tsx";
import { TopologyCanvas } from "./features/topology/topology-canvas.tsx";
import type { CommunicationStatus } from "./model/communication-event.ts";
import type { SourceStatus } from "./model/communication-source.ts";
import type { Selection } from "./model/selection.ts";
import type { Topology } from "./model/topology.ts";
import { useCommunicationStats } from "./stores/communication-stats.ts";
import { createCommunicationSource } from "./transport/create-source.ts";

const SOURCE = createCommunicationSource(import.meta.env, window.location);
const EMPTY_TOPOLOGY: Topology = { nodes: [], edges: [] };

const STATUS_TEXT: Record<SourceStatus, string> = {
  demo: "ダミーの通信イベントを表示中",
  connecting: "サーバーに接続中…",
  open: "サーバーから受信中",
  reconnecting: "サーバーとの接続が切れた。再接続中…",
};

const LEGEND = Object.entries(STATUS_COLORS) as [CommunicationStatus, string][];

export function App() {
  const [selection, setSelection] = useState<Selection>();
  const [topology, setTopology] = useState(EMPTY_TOPOLOGY);
  const [status, setStatus] = useState<SourceStatus>();
  const recordEvent = useCommunicationStats((state) => state.record);

  useEffect(() => SOURCE.subscribeTopology(setTopology), []);
  useEffect(() => SOURCE.subscribeStatus(setStatus), []);
  useEffect(() => SOURCE.subscribeEvents(recordEvent), [recordEvent]);

  return (
    <main className="app">
      <TopologyCanvas
        topology={topology}
        subscribe={SOURCE.subscribeEvents}
        selection={selection}
        onSelectionChange={setSelection}
      />
      <header className="hud">
        <h1>hotaru</h1>
        <p className={status === "reconnecting" ? "hud-warning" : undefined}>
          {status === undefined ? "" : STATUS_TEXT[status]}
        </p>
        <ul className="legend">
          {LEGEND.map(([status, color]) => (
            <li key={status}>
              <span className="dot" style={{ background: color, boxShadow: `0 0 8px ${color}` }} />
              {status}
            </li>
          ))}
        </ul>
        <p className="hint">ホイールでズーム / ドラッグで移動 / クリックで詳細</p>
      </header>
      {selection !== undefined && (
        <CommunicationDetail selection={selection} onClose={() => setSelection(undefined)} />
      )}
    </main>
  );
}

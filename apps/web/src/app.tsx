import { useEffect, useState } from "react";
import { STATUS_COLORS } from "./engine/status-colors.ts";
import { CommunicationDetail } from "./features/inspector/communication-detail.tsx";
import { TopologyCanvas } from "./features/topology/topology-canvas.tsx";
import type { CommunicationStatus } from "./model/communication-event.ts";
import type { Selection } from "./model/selection.ts";
import { useCommunicationStats } from "./stores/communication-stats.ts";
import { DEMO_INITIAL_ROUTES, DEMO_ROUTES, topologyFromRoutes } from "./transport/demo-topology.ts";
import { startDummyEventSource } from "./transport/dummy-event-source.ts";
import { shareSubscription } from "./transport/share-subscription.ts";

// 初期トポロジーに無いサービスも流し、通信から見つかったサービスが追加される様子を見せる
const DEMO_TOPOLOGY = topologyFromRoutes(DEMO_INITIAL_ROUTES);
const subscribeDemoEvents = shareSubscription((listener) =>
  startDummyEventSource({ routes: DEMO_ROUTES }, listener),
);

const LEGEND = Object.entries(STATUS_COLORS) as [CommunicationStatus, string][];

export function App() {
  const [selection, setSelection] = useState<Selection>();
  const recordEvent = useCommunicationStats((state) => state.record);

  useEffect(() => subscribeDemoEvents(recordEvent), [recordEvent]);

  return (
    <main className="app">
      <TopologyCanvas
        topology={DEMO_TOPOLOGY}
        subscribe={subscribeDemoEvents}
        selection={selection}
        onSelectionChange={setSelection}
      />
      <header className="hud">
        <h1>hotaru</h1>
        <p>ダミーの通信イベントを表示中</p>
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

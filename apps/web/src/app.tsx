import { STATUS_COLORS } from "./engine/status-colors.ts";
import { TopologyCanvas } from "./features/topology/topology-canvas.tsx";
import type {
  CommunicationEventListener,
  CommunicationStatus,
} from "./model/communication-event.ts";
import { DEMO_ROUTES, topologyFromRoutes } from "./transport/demo-topology.ts";
import { startDummyEventSource } from "./transport/dummy-event-source.ts";

const DEMO_TOPOLOGY = topologyFromRoutes(DEMO_ROUTES);

function subscribeDummyEvents(listener: CommunicationEventListener): () => void {
  return startDummyEventSource({ routes: DEMO_ROUTES }, listener);
}

const LEGEND = Object.entries(STATUS_COLORS) as [CommunicationStatus, string][];

export function App() {
  return (
    <main className="app">
      <TopologyCanvas topology={DEMO_TOPOLOGY} subscribe={subscribeDummyEvents} />
      <header className="hud">
        <h1>network-visualizer</h1>
        <p>ダミーの通信イベントを表示中</p>
        <ul className="legend">
          {LEGEND.map(([status, color]) => (
            <li key={status}>
              <span className="dot" style={{ background: color, boxShadow: `0 0 8px ${color}` }} />
              {status}
            </li>
          ))}
        </ul>
      </header>
    </main>
  );
}

import { useEffect, useState } from "react";
import { STATUS_COLORS } from "./engine/status-colors.ts";
import { IncidentBanner } from "./features/incident/incident-banner.tsx";
import { useIncident } from "./features/incident/use-incident.ts";
import { InspectorPanel } from "./features/inspector/inspector-panel.tsx";
import { useInspector } from "./features/inspector/use-inspector.ts";
import { LanguageSwitch } from "./features/locale/language-switch.tsx";
import { TimeBar } from "./features/time-travel/time-bar.tsx";
import { TopologyCanvas } from "./features/topology/topology-canvas.tsx";
import { TraceSearch } from "./features/traces/trace-search.tsx";
import type { CommunicationStatus } from "./model/communication-event.ts";
import type { SourceStatus } from "./model/communication-source.ts";
import { selectRecord, useCommunicationStats } from "./stores/communication-stats.ts";
import { INCIDENTS } from "./stores/incidents.ts";
import { useMessages } from "./stores/locale.ts";
import { TRACES } from "./stores/traces.ts";
import { createCommunicationSource } from "./transport/create-source.ts";
import { createHistory } from "./transport/history-api.ts";
import { ViewSource } from "./transport/view-source.ts";
import { parseViewOptions } from "./view-options.ts";

const VIEW_OPTIONS = parseViewOptions(window.location.search);
const SOURCE = createCommunicationSource(
  import.meta.env,
  window.location,
  VIEW_OPTIONS.demoEventsPerSecond,
);
const VIEW = new ViewSource(SOURCE);
const HISTORY = createHistory(import.meta.env, window.location);

const LEGEND = Object.entries(STATUS_COLORS) as [CommunicationStatus, string][];

export function App() {
  const inspector = useInspector();
  const { incident, highlight, dismiss } = useIncident();
  const [status, setStatus] = useState<SourceStatus>();
  const recordEvent = useCommunicationStats(selectRecord);
  const t = useMessages();

  useEffect(function followStatus() {
    return SOURCE.subscribeStatus(setStatus);
  }, []);
  useEffect(
    function recordStats() {
      return SOURCE.subscribeEvents(recordEvent);
    },
    [recordEvent],
  );
  useEffect(function recordTraces() {
    return SOURCE.subscribeEvents(TRACES.record);
  }, []);
  useEffect(function watchFailures() {
    return SOURCE.subscribeEvents(INCIDENTS.record);
  }, []);
  useEffect(function recordHistory() {
    return HISTORY.record && SOURCE.subscribeEvents(HISTORY.record);
  }, []);

  return (
    <main className="app">
      <TopologyCanvas
        source={VIEW}
        selection={inspector.highlight ?? highlight}
        replay={inspector.replayControl.replay}
        onSelectionChange={inspector.select}
        showStats={VIEW_OPTIONS.showStats}
      />
      <header className="hud">
        <div className="hud-title">
          <h1>hotaru</h1>
          <LanguageSwitch />
        </div>
        <p role="status" className={status === "reconnecting" ? "hud-warning" : undefined}>
          {status === undefined ? "" : t.sourceStatus[status]}
        </p>
        <ul className="legend">
          {LEGEND.map(function renderLegendItem([status, color]) {
            return (
              <li key={status}>
                <span
                  className="dot"
                  style={{ background: color, boxShadow: `0 0 8px ${color}` }}
                />
                {status}
              </li>
            );
          })}
        </ul>
        <p className="hint hint-mouse">{t.hint}</p>
        <p className="hint hint-touch">{t.touchHint}</p>
        <TraceSearch findInHistory={HISTORY.findTraceEvents} inspector={inspector} />
      </header>
      {incident !== undefined && (
        <IncidentBanner
          key={incident.cause}
          incident={incident}
          findInHistory={HISTORY.findTraceEvents}
          inspector={inspector}
          onDismiss={dismiss}
        />
      )}
      <InspectorPanel inspector={inspector} fetchLogs={HISTORY.fetchLogs} />
      <TimeBar history={HISTORY} view={VIEW} />
    </main>
  );
}

import { useEffect, useState } from "react";
import { Hud } from "./features/hud/hud.tsx";
import { IncidentBanner } from "./features/incident/incident-banner.tsx";
import { useIncident } from "./features/incident/use-incident.ts";
import { InspectorPanel } from "./features/inspector/inspector-panel.tsx";
import { useInspector } from "./features/inspector/use-inspector.ts";
import { TimeBar } from "./features/time-travel/time-bar.tsx";
import { TopologyCanvas } from "./features/topology/topology-canvas.tsx";
import { useGroupedReplay } from "./features/topology/use-grouped-replay.ts";
import type { SourceStatus } from "./model/communication-source.ts";
import { selectionIn } from "./model/grouping.ts";
import type { Selection } from "./model/selection.ts";
import { selectRecord, useCommunicationStats } from "./stores/communication-stats.ts";
import {
  forgetServiceRoutes,
  recordRoutes,
  SEEN,
  selectGrouping,
  useGrouping,
} from "./stores/grouping.ts";
import { INCIDENTS } from "./stores/incidents.ts";
import { TRACES } from "./stores/traces.ts";
import { createCommunicationSource } from "./transport/create-source.ts";
import { createHostSource, createServiceSource } from "./transport/graph-source.ts";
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
const GRAPHS = {
  service: createServiceSource(VIEW, SEEN.service),
  host: createHostSource(VIEW, SEEN.host),
};
const HISTORY = createHistory(import.meta.env, window.location);

export function App() {
  const grouping = useGrouping(selectGrouping);
  const inspector = useInspector(grouping, HISTORY.findTraceEvents);
  const replay = useGroupedReplay(inspector.replayControl.replay, grouping);
  const { incident, highlight, dismiss } = useIncident();
  const [status, setStatus] = useState<SourceStatus>();
  const recordEvent = useCommunicationStats(selectRecord);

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
  useEffect(function followSnapshots() {
    return SOURCE.subscribeTopology(forgetServiceRoutes);
  }, []);
  useEffect(function recordSeenRoutes() {
    return SOURCE.subscribeEvents(recordRoutes);
  }, []);
  useEffect(function recordHistory() {
    return HISTORY.record && SOURCE.subscribeEvents(HISTORY.record);
  }, []);

  function selectOnGraph(picked: Selection | undefined): void {
    inspector.select(selectionIn(grouping, picked));
  }

  return (
    <main className="app">
      <TopologyCanvas
        source={GRAPHS[grouping]}
        // 障害の範囲はサービスごとに求めるので、ホストごとのグラフには重ねない
        selection={inspector.highlight ?? (grouping === "host" ? undefined : highlight)}
        replay={replay}
        onSelectionChange={selectOnGraph}
        showStats={VIEW_OPTIONS.showStats}
      />
      <Hud status={status} findInHistory={HISTORY.findTraceEvents} inspector={inspector} />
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

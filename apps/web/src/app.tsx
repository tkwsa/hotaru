import { useEffect, useMemo, useState } from "react";
import { Hud } from "./features/hud/hud.tsx";
import { IncidentBanner } from "./features/incident/incident-banner.tsx";
import { useIncident } from "./features/incident/use-incident.ts";
import { InspectorPanel } from "./features/inspector/inspector-panel.tsx";
import { useInspector } from "./features/inspector/use-inspector.ts";
import { TimeBar } from "./features/time-travel/time-bar.tsx";
import { TopologyCanvas } from "./features/topology/topology-canvas.tsx";
import type { SourceStatus } from "./model/communication-source.ts";
import { replayBetweenHosts, selectionIn } from "./model/grouping.ts";
import type { Selection } from "./model/selection.ts";
import { selectRecord, useCommunicationStats } from "./stores/communication-stats.ts";
import { hostTopology, selectGrouping, useGrouping } from "./stores/grouping.ts";
import { INCIDENTS } from "./stores/incidents.ts";
import { TRACES } from "./stores/traces.ts";
import { createCommunicationSource } from "./transport/create-source.ts";
import { createHistory } from "./transport/history-api.ts";
import { createHostSource } from "./transport/host-source.ts";
import { ViewSource } from "./transport/view-source.ts";
import { parseViewOptions } from "./view-options.ts";

const VIEW_OPTIONS = parseViewOptions(window.location.search);
const SOURCE = createCommunicationSource(
  import.meta.env,
  window.location,
  VIEW_OPTIONS.demoEventsPerSecond,
);
const VIEW = new ViewSource(SOURCE);
const HOST_VIEW = createHostSource(VIEW, hostTopology);
const HISTORY = createHistory(import.meta.env, window.location);

export function App() {
  const grouping = useGrouping(selectGrouping);
  const byHost = grouping === "host";
  const inspector = useInspector(grouping);
  const { replay } = inspector.replayControl;
  const shownReplay = useMemo(
    function regroupReplay() {
      return byHost && replay !== undefined ? replayBetweenHosts(replay) : replay;
    },
    [byHost, replay],
  );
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
  useEffect(function recordHosts() {
    return SOURCE.subscribeEvents(useGrouping.getState().record);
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
        source={byHost ? HOST_VIEW : VIEW}
        // 障害の範囲はサービスごとに求めるので、ホストごとのグラフには重ねない
        selection={inspector.highlight ?? (byHost ? undefined : highlight)}
        replay={shownReplay}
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

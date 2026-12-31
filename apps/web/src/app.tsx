import { useEffect, useState } from "react";
import { useFilteredGraph } from "./features/graph-filter/use-filtered-graph.ts";
import { Hud } from "./features/hud/hud.tsx";
import { IncidentBanner } from "./features/incident/incident-banner.tsx";
import { useIncident } from "./features/incident/use-incident.ts";
import { InspectorPanel } from "./features/inspector/inspector-panel.tsx";
import { useInspector } from "./features/inspector/use-inspector.ts";
import { useRecording } from "./features/recording/use-recording.ts";
import { TimeBar } from "./features/time-travel/time-bar.tsx";
import { TopologyCanvas } from "./features/topology/topology-canvas.tsx";
import { useGroupedReplay } from "./features/topology/use-grouped-replay.ts";
import { useReplayKinds } from "./features/topology/use-replay-kinds.ts";
import type { SourceStatus } from "./model/communication-source.ts";
import { pickedNodeId, selectionIn } from "./model/grouping.ts";
import type { Selection } from "./model/selection.ts";
import { useDemoScenario } from "./stores/demo-scenario.ts";
import { SEEN, selectGrouping, useGrouping } from "./stores/grouping.ts";
import { createCommunicationSource } from "./transport/create-source.ts";
import { type DemoTrouble, troubleAt } from "./transport/demo-faults.ts";
import { createHostSource, createServiceSource } from "./transport/graph-source.ts";
import { createHistory } from "./transport/history-api.ts";
import { ViewSource } from "./transport/view-source.ts";
import { parseViewOptions } from "./view-options.ts";

const VIEW_OPTIONS = parseViewOptions(window.location.search);
useDemoScenario.getState().choose(VIEW_OPTIONS.demoScenario);
const SOURCE = createCommunicationSource(import.meta.env, window.location, {
  eventsPerSecond: VIEW_OPTIONS.demoEventsPerSecond,
  trouble: currentTrouble,
});
const VIEW = new ViewSource(SOURCE);
const GRAPHS = {
  service: createServiceSource(VIEW, SEEN.service),
  host: createHostSource(VIEW, SEEN.host),
};
const HISTORY = createHistory(import.meta.env, window.location);

function currentTrouble(): DemoTrouble | undefined {
  const { scenario, chosenAt } = useDemoScenario.getState();
  return troubleAt(scenario, Date.now() - chosenAt);
}

export function App() {
  const grouping = useGrouping(selectGrouping);
  const inspector = useInspector(grouping, HISTORY.findTraceEvents);
  useReplayKinds(inspector.replayControl.replay);
  const replay = useGroupedReplay(inspector.replayControl.replay, grouping);
  const { incident, highlight, dismiss } = useIncident(inspector.highlight, grouping);
  const pickedId = pickedNodeId(grouping, inspector.selection);
  const { shown, filtered } = useFilteredGraph(pickedId, highlight);
  const [target, setTarget] = useState<{ id: string }>();
  const [status, setStatus] = useState<SourceStatus>();

  useEffect(function followStatus() {
    return SOURCE.subscribeStatus(setStatus);
  }, []);
  useRecording(SOURCE, HISTORY);

  function selectOnGraph(picked: Selection | undefined): void {
    inspector.select(selectionIn(grouping, picked));
  }

  function findNode(id: string): void {
    selectOnGraph({ kind: "node", id });
    setTarget({ id });
  }

  return (
    <main className="app">
      <TopologyCanvas
        source={GRAPHS[grouping]}
        grouping={grouping}
        selection={filtered}
        replay={replay}
        pickedId={pickedId}
        target={target}
        onSelectionChange={selectOnGraph}
        showStats={VIEW_OPTIONS.showStats}
      />
      <Hud
        status={status}
        hasScenarios={status === "demo" && VIEW_OPTIONS.demoEventsPerSecond === undefined}
        findInHistory={HISTORY.findTraceEvents}
        inspector={inspector}
        pickedId={pickedId}
        shown={shown}
        onFind={findNode}
      />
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

import { useEffect } from "react";
import type { CommunicationSource } from "../../model/communication-source.ts";
import type { History } from "../../model/history.ts";
import { forgetServiceRoutes } from "../../stores/grouping.ts";
import { DEMO_FAILURES, recordDemoCall } from "../../stores/incidents.ts";
import { forgetReports, recordLiveTraffic } from "../../stores/live-traffic.ts";
import { recordKinds, resetKinds } from "../../stores/node-kinds.ts";
import { startRefreshing } from "../../stores/recent-traffic.ts";
import { TRACES } from "../../stores/traces.ts";

/** 届いた通信を、画面の各所が読む記録に渡し続ける */
export function useRecording(source: CommunicationSource, history: History): void {
  useEffect(
    function forgetReportsOnClose() {
      return source.subscribeStatus(forgetReports);
    },
    [source],
  );
  useEffect(
    function recordTraffic() {
      return source.subscribeTraffic(recordLiveTraffic);
    },
    [source],
  );
  useEffect(startRefreshing, []);
  useEffect(
    function recordTraces() {
      return source.subscribeEvents(TRACES.record);
    },
    [source],
  );
  useEffect(
    function watchFailures() {
      return DEMO_FAILURES && source.subscribeEvents(recordDemoCall);
    },
    [source],
  );
  useEffect(
    function followSnapshots() {
      return source.subscribeTopology(forgetServiceRoutes);
    },
    [source],
  );
  useEffect(
    function recordEventKinds() {
      return source.subscribeEvents(recordKinds);
    },
    [source],
  );
  useEffect(
    function followKinds() {
      return source.subscribeTopology(resetKinds);
    },
    [source],
  );
  useEffect(
    function recordHistory() {
      return history.record && source.subscribeEvents(history.record);
    },
    [source, history],
  );
}

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Grouping } from "../../model/grouping.ts";
import type { Highlight } from "../../model/highlight.ts";
import type { Incident } from "../../model/incident.ts";
import { withIncident } from "../../model/trace-highlight.ts";
import { selectIsPast, useCommunicationStats } from "../../stores/communication-stats.ts";
import { INCIDENTS } from "../../stores/incidents.ts";

const CHECK_INTERVAL_MS = 1000;

export type IncidentView = {
  incident: Incident | undefined;
  /** グラフで強調するもの。選んでいるものが無ければ障害の範囲 */
  highlight: Highlight | undefined;
  dismiss: () => void;
};

/** 今起きている障害。過去を見ているあいだは、見ている通信のものではないので出さない */
export function useIncident(picked: Highlight | undefined, grouping: Grouping): IncidentView {
  const [found, setFound] = useState<Incident>();
  const isPast = useCommunicationStats(selectIsPast);
  useEffect(function checkRegularly() {
    const timer = setInterval(function check() {
      setFound(INCIDENTS.check());
    }, CHECK_INTERVAL_MS);
    return function stop() {
      clearInterval(timer);
    };
  }, []);
  const dismiss = useCallback(function dismiss() {
    INCIDENTS.dismiss();
    setFound(INCIDENTS.check());
  }, []);

  const incident = isPast ? undefined : found;
  const highlight = useMemo(
    function highlightOf(): Highlight | undefined {
      // 障害の範囲はサービスごとに求めるので、ホストごとのグラフには重ねない
      const isShown = incident !== undefined && grouping === "service";
      return withIncident(picked, isShown ? { kind: "incident", ...incident } : undefined);
    },
    [picked, incident, grouping],
  );
  return { incident, highlight, dismiss };
}

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Incident } from "../../model/incident.ts";
import type { Highlight } from "../../model/selection.ts";
import { selectIsPast, useCommunicationStats } from "../../stores/communication-stats.ts";
import { INCIDENTS } from "../../stores/incidents.ts";

const CHECK_INTERVAL_MS = 1000;

export type IncidentView = {
  incident: Incident | undefined;
  highlight: Highlight | undefined;
  dismiss: () => void;
};

/** 今起きている障害。過去を見ているあいだは、見ている通信のものではないので出さない */
export function useIncident(): IncidentView {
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
      return incident && { kind: "incident", ...incident };
    },
    [incident],
  );
  return { incident, highlight, dismiss };
}

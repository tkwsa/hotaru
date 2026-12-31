import type { SlowRoute } from "../../model/slow-routes.ts";
import { edgeKey, type TopologyEdge } from "../../model/topology.ts";
import { useMessages } from "../../stores/locale.ts";
import { useSlowRoutes } from "../../stores/slow-routes.ts";
import { formatLatency } from "./format-traffic.ts";

/** ends に合う経路のうち、普段より遅いものと、その根拠 */
export function SlowNote({ ends }: { ends: Partial<TopologyEdge> }) {
  const t = useMessages().slow;
  const slow = [...useSlowRoutes().values()].filter(function isHere({ source, target }) {
    return source === (ends.source ?? source) && target === (ends.target ?? target);
  });
  return slow.map(function renderRoute({ source, target, usualMs, latencyMs }: SlowRoute) {
    return (
      <p key={edgeKey(source, target)} className="slow-note">
        {t.note(source, target, formatLatency(usualMs), formatLatency(latencyMs))}
      </p>
    );
  });
}

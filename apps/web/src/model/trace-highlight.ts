import type { CommunicationEvent } from "./communication-event.ts";
import { endsOf, type Grouping } from "./grouping.ts";
import type { Highlight, TraceHighlight } from "./highlight.ts";
import { edgeKey } from "./topology.ts";
import type { TraceTimeline } from "./trace-timeline.ts";

/** 開いているトレースの強調。通信を選んでいれば、線はその経路だけにする */
export function traceHighlight(
  { events, omittedCount }: TraceTimeline,
  focused: CommunicationEvent | undefined,
  grouping: Grouping,
): TraceHighlight {
  const nodes = new Set<string>();
  for (const event of events) {
    const { source, target } = endsOf(event, grouping);
    nodes.add(source).add(target);
  }
  const edges = new Set<string>();
  const failedEdges = new Set<string>();
  for (const event of focused === undefined ? events : [focused]) {
    const { source, target } = endsOf(event, grouping);
    edges.add(edgeKey(source, target));
    if (event.status === "error") {
      failedEdges.add(edgeKey(source, target));
    }
  }
  return {
    kind: "trace",
    nodes,
    edges,
    failedEdges,
    dimsOthers: omittedCount === 0,
    selected: innerNodeOf(focused, grouping),
  };
}

/** 両端が同じ通信には線が無いので、そのノードを強調する */
function innerNodeOf(
  focused: CommunicationEvent | undefined,
  grouping: Grouping,
): string | undefined {
  if (focused === undefined) {
    return undefined;
  }
  const { source, target } = endsOf(focused, grouping);
  return source === target ? source : undefined;
}

/** 選んだものを障害より優先する。トレースを開いているあいだも、原因の疑いがあるサービスは示し続ける */
export function withIncident(
  picked: Highlight | undefined,
  incident: Highlight | undefined,
): Highlight | undefined {
  if (picked === undefined) {
    return incident;
  }
  return picked.kind === "trace" && incident?.kind === "incident"
    ? { ...picked, cause: incident.cause }
    : picked;
}

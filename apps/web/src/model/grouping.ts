import type { CallEnds, CommunicationEvent, Place } from "./communication-event.ts";
import type { Highlight } from "./highlight.ts";
import type { Replay, ReplayStep } from "./replay.ts";
import { isEdgeHighlighted, type Selection } from "./selection.ts";
import type { TopologyEdge } from "./topology.ts";

/** グラフのノードを何でまとめるか */
export type Grouping = "service" | "host";

/** ホストの分からない相手をまとめるノード */
export const UNKNOWN_HOST = "unknown";

export function hostOf(place: Place | undefined): string {
  return place?.host ?? UNKNOWN_HOST;
}

/** 画面に出すホストの名前 */
export function hostLabel(id: string, unknownHost: string): string {
  return id === UNKNOWN_HOST ? unknownHost : id;
}

/** グラフに描くときの、通信の両端のノード */
export function endsOf(call: CallEnds, grouping: Grouping): TopologyEdge {
  const { source, target, sourcePlace, targetPlace } = call;
  return grouping === "service"
    ? { source, target }
    : { source: hostOf(sourcePlace), target: hostOf(targetPlace) };
}

/** ホストどうしの通信として描けるように、両端を置き換える */
export function betweenHosts(event: CommunicationEvent): CommunicationEvent {
  return { ...event, ...endsOf(event, "host") };
}

export function replayBetweenHosts(replay: Replay): Replay {
  const steps = replay.steps.map(function regroup(step): ReplayStep {
    return { ...step, event: betweenHosts(step.event) };
  });
  return { ...replay, steps };
}

/** 選んだサービス・経路・ホストが関わる通信か */
export function isCallOf(selection: Selection, event: CommunicationEvent): boolean {
  if (selection.kind === "host") {
    const { source, target } = endsOf(event, "host");
    return selection.id === source || selection.id === target;
  }
  return isEdgeHighlighted(selection, event);
}

/** グラフで押したものを、詳細に出す対象にする。ホストどうしの線には、まだ見せるものが無い */
export function selectionIn(
  grouping: Grouping,
  picked: Selection | undefined,
): Selection | undefined {
  if (grouping === "service" || picked === undefined) {
    return picked;
  }
  return picked.kind === "node" ? { kind: "host", id: picked.id } : undefined;
}

/** 詳細に出しているものを、グラフで強調する形にする。別のまとめ方で選んだものは、今のグラフには無い */
export function highlightOf(
  grouping: Grouping,
  selection: Selection | undefined,
): Highlight | undefined {
  if (selection?.kind === "host") {
    return grouping === "host" ? { kind: "node", id: selection.id } : undefined;
  }
  return grouping === "service" ? selection : undefined;
}

/** 詳細に出しているサービスかホストの、今のグラフでのノード */
export function pickedNodeId(
  grouping: Grouping,
  selection: Selection | undefined,
): string | undefined {
  const highlight = highlightOf(grouping, selection);
  return highlight?.kind === "node" ? highlight.id : undefined;
}

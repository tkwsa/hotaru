import { isSameSet, nearbyPart } from "./graph-filter.ts";
import type { Highlight, TraceHighlight } from "./highlight.ts";
import type { Selection } from "./selection.ts";
import type { TopologyEdge } from "./topology.ts";

/** 利用者が調べているもの。障害の知らせや絞り込みは含まない */
export type Focus = Selection | TraceHighlight | undefined;

export function focusOf(highlight: Highlight | undefined): Focus {
  if (highlight?.kind === "filtered") {
    return focusOf(highlight.picked);
  }
  return highlight?.kind === "incident" ? undefined : highlight;
}

/** 調べるのに見えていてほしいノード。起点か、選んだものが先頭 */
export function focusedNodes(focus: Focus, edges: Iterable<TopologyEdge>): ReadonlySet<string> {
  switch (focus?.kind) {
    case "trace":
      return focus.nodes;
    case "edge":
      return new Set([focus.source, focus.target]);
    case "node":
      return nearbyPart(edges, focus.id).nodes;
    default:
      return new Set();
  }
}

/** 図を合わせ直さなくてよいか。開いているトレースは、通ったノードが増えなければ同じとみなす */
export function isSameFocus(a: Focus, b: Focus): boolean {
  if (a?.kind === "trace" && b?.kind === "trace") {
    return isSameSet(a.nodes, b.nodes);
  }
  if (a?.kind === "edge" && b?.kind === "edge") {
    return a.source === b.source && a.target === b.target;
  }
  return a?.kind === "node" && b?.kind === "node" ? a.id === b.id : a === b;
}

/** next は、prev のトレースに通ったノードが増えたものか */
export function isGrownTrace(prev: Focus, next: Focus): boolean {
  return (
    prev?.kind === "trace" &&
    next?.kind === "trace" &&
    [...prev.nodes].every(next.nodes.has, next.nodes)
  );
}

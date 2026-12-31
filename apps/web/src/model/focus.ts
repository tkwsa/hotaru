import type { Highlight } from "./highlight.ts";
import type { TopologyEdge } from "./topology.ts";

/** 選んだものを調べるのに見えていてほしいノード。選んだものと、直接つながる相手か、トレースが通ったもの */
export function focusedNodes(
  highlight: Highlight | undefined,
  edges: Iterable<TopologyEdge>,
): ReadonlySet<string> {
  switch (highlight?.kind) {
    case "filtered":
      return focusedNodes(highlight.picked, edges);
    case "trace":
      return highlight.nodes;
    case "edge":
      return new Set([highlight.source, highlight.target]);
    case "node":
      return withPeers(highlight.id, edges);
    default:
      return new Set();
  }
}

function withPeers(id: string, edges: Iterable<TopologyEdge>): Set<string> {
  const nodes = new Set([id]);
  for (const { source, target } of edges) {
    if (source === id || target === id) {
      nodes.add(source).add(target);
    }
  }
  return nodes;
}

export function isSameFocus(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  return a.size === b.size && [...a].every(b.has, b);
}

import type { FilteredHighlight, GraphPart, Highlight } from "./highlight.ts";
import type { RouteTotals } from "./route-totals.ts";
import { edgeKey, type TopologyEdge } from "./topology.ts";

/** グラフの絞り込み。nearby は center と、それに直接つながる相手 */
export type GraphFilter =
  | { kind: "all" }
  | { kind: "failing" }
  | { kind: "nearby"; center: string };

function partOf(edges: Iterable<TopologyEdge>, nodes = new Set<string>()): GraphPart {
  const keys = new Set<string>();
  for (const { source, target } of edges) {
    nodes.add(source).add(target);
    keys.add(edgeKey(source, target));
  }
  return { nodes, edges: keys, isFailing: false };
}

/** 失敗した経路と、その両端 */
export function failingPart(routes: readonly RouteTotals[]): GraphPart {
  const failed = routes.filter(function hasFailed(route) {
    return route.errorCount > 0;
  });
  return { ...partOf(failed), isFailing: true };
}

export function nearbyPart(edges: Iterable<TopologyEdge>, center: string): GraphPart {
  const touching = [...edges].filter(function touches({ source, target }) {
    return source === center || target === center;
  });
  return partOf(touching, new Set([center]));
}

export function isSameSet(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  if (a.size !== b.size) {
    return false;
  }
  for (const value of a) {
    if (!b.has(value)) {
      return false;
    }
  }
  return true;
}

export function isSamePart(a: GraphPart | undefined, b: GraphPart | undefined): boolean {
  if (a === undefined || b === undefined) {
    return a === b;
  }
  return a.isFailing === b.isFailing && isSameSet(a.nodes, b.nodes) && isSameSet(a.edges, b.edges);
}

/** 絞り込みを強調に重ねる。トレースを開いているあいだは、トレースの強調だけにする */
export function withFilter(
  picked: Highlight | undefined,
  part: GraphPart | undefined,
): Highlight | undefined {
  if (part === undefined || picked?.kind === "trace" || picked?.kind === "filtered") {
    return picked;
  }
  return { kind: "filtered", part, picked } satisfies FilteredHighlight;
}

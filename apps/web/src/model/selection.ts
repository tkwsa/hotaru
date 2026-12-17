import type { TopologyEdge } from "./topology.ts";

/** 詳細表示の対象。サービス（ノード）か、サービス間の通信経路（エッジ）のどちらか。 */
export type Selection =
  | { kind: "node"; id: string }
  | { kind: "edge"; source: string; target: string };

export function isNodeSelected(selection: Selection | undefined, nodeId: string): boolean {
  return selection?.kind === "node" && selection.id === nodeId;
}

/** 選択中の経路そのもの、または選択中のサービスにつながる経路なら true。 */
export function isEdgeHighlighted(selection: Selection | undefined, edge: TopologyEdge): boolean {
  if (selection === undefined) {
    return false;
  }
  if (selection.kind === "node") {
    return selection.id === edge.source || selection.id === edge.target;
  }
  return selection.source === edge.source && selection.target === edge.target;
}

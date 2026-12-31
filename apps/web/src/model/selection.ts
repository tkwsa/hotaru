import type { Highlight } from "./highlight.ts";
import { edgeKey, type TopologyEdge } from "./topology.ts";

/** 詳細表示の対象。サービス、サービス間の通信経路、サービスが動いているホストのどれか。 */
export type Selection =
  | { kind: "node"; id: string }
  | { kind: "edge"; source: string; target: string }
  | { kind: "host"; id: string };

export type NodeEmphasis = "normal" | "selected" | "cause" | "dimmed";

export function nodeEmphasis(selection: Highlight | undefined, nodeId: string): NodeEmphasis {
  if (selection?.kind === "filtered") {
    const picked = nodeEmphasis(selection.picked, nodeId);
    if (picked === "selected" || picked === "cause") {
      return picked;
    }
    // 選んだ線は明るいままなので、どこからどこへの線か読めるように両端も残す
    const isEnd =
      selection.picked?.kind === "edge" &&
      (selection.picked.source === nodeId || selection.picked.target === nodeId);
    return isEnd || selection.part.nodes.has(nodeId) ? "normal" : "dimmed";
  }
  if (selection?.kind === "incident") {
    if (selection.cause === nodeId) {
      return "cause";
    }
    return selection.services.has(nodeId) ? "normal" : "dimmed";
  }
  if (selection?.kind === "trace") {
    if (selection.selected === nodeId) {
      return "selected";
    }
    if (selection.cause === nodeId) {
      return "cause";
    }
    return selection.nodes.has(nodeId) || !selection.dimsOthers ? "normal" : "dimmed";
  }
  return selection?.kind === "node" && selection.id === nodeId ? "selected" : "normal";
}

/** 選択中の経路そのもの、または選択中のサービスにつながる経路、トレースや障害の失敗が通った経路なら true。 */
export function isEdgeHighlighted(selection: Highlight | undefined, edge: TopologyEdge): boolean {
  // ホストは、ホストごとにまとめたグラフで node として渡される
  if (selection === undefined || selection.kind === "host") {
    return false;
  }
  if (selection.kind === "filtered") {
    // 選んだものの線は残すが、障害の線は絞り込みに合わせる
    const isShown = selection.picked?.kind !== "incident" || isEdgeInPart(selection, edge);
    return isShown && isEdgeHighlighted(selection.picked, edge);
  }
  if (selection.kind === "trace" || selection.kind === "incident") {
    return selection.edges.has(edgeKey(edge.source, edge.target));
  }
  if (selection.kind === "node") {
    return selection.id === edge.source || selection.id === edge.target;
  }
  return selection.source === edge.source && selection.target === edge.target;
}

/** 絞り込みに残った経路か */
export function isEdgeInPart(selection: Highlight | undefined, edge: TopologyEdge): boolean {
  return (
    selection?.kind === "filtered" && selection.part.edges.has(edgeKey(edge.source, edge.target))
  );
}

/** 強調する経路のうち、失敗が通ったもの */
export function isEdgeFailed(selection: Highlight | undefined, edge: TopologyEdge): boolean {
  if (selection?.kind === "trace") {
    return selection.failedEdges.has(edgeKey(edge.source, edge.target));
  }
  const isIncident =
    selection?.kind === "incident" ||
    (selection?.kind === "filtered" && selection.picked?.kind === "incident");
  return isIncident && isEdgeHighlighted(selection, edge);
}

/** 強調しない経路を暗くするか */
export function dimsOtherEdges(selection: Highlight | undefined): boolean {
  if (selection?.kind === "trace") {
    return selection.dimsOthers;
  }
  return selection?.kind === "incident" || selection?.kind === "filtered";
}

/** 強調にも絞り込みにも入らず、暗くする経路か */
export function isEdgeDimmed(selection: Highlight | undefined, edge: TopologyEdge): boolean {
  return (
    dimsOtherEdges(selection) &&
    !isEdgeHighlighted(selection, edge) &&
    !isEdgeInPart(selection, edge)
  );
}

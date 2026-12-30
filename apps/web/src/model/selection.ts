import { edgeKey, type TopologyEdge } from "./topology.ts";

/** 詳細表示の対象。サービス、サービス間の通信経路、サービスが動いているホストのどれか。 */
export type Selection =
  | { kind: "node"; id: string }
  | { kind: "edge"; source: string; target: string }
  | { kind: "host"; id: string };

/** 障害の原因と、失敗が伝わった経路（キーは edgeKey）。それ以外は暗くする */
type IncidentHighlight = {
  kind: "incident";
  cause: string;
  edges: ReadonlySet<string>;
  services: ReadonlySet<string>;
};

/** 開いているトレース（経路のキーは edgeKey） */
export type TraceHighlight = {
  kind: "trace";
  nodes: ReadonlySet<string>;
  edges: ReadonlySet<string>;
  failedEdges: ReadonlySet<string>;
  /** 通っていないものを暗くする。省略した通信があると、通っていないとは言えないので false */
  dimsOthers: boolean;
  /** 線の無い通信を選んだとき、そのノード */
  selected?: string | undefined;
  /** 起きている障害の、原因の疑いがあるサービス */
  cause?: string | undefined;
};

/** グラフで強調するもの。選択そのものか、1 つのトレースか、障害 */
export type Highlight = Selection | TraceHighlight | IncidentHighlight;

export type NodeEmphasis = "normal" | "selected" | "cause" | "dimmed";

export function nodeEmphasis(selection: Highlight | undefined, nodeId: string): NodeEmphasis {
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
  if (selection.kind === "trace" || selection.kind === "incident") {
    return selection.edges.has(edgeKey(edge.source, edge.target));
  }
  if (selection.kind === "node") {
    return selection.id === edge.source || selection.id === edge.target;
  }
  return selection.source === edge.source && selection.target === edge.target;
}

/** 強調する経路のうち、失敗が通ったもの */
export function isEdgeFailed(selection: Highlight | undefined, edge: TopologyEdge): boolean {
  if (selection?.kind === "trace") {
    return selection.failedEdges.has(edgeKey(edge.source, edge.target));
  }
  return selection?.kind === "incident" && isEdgeHighlighted(selection, edge);
}

/** 強調しない経路を暗くするか */
export function dimsOtherEdges(selection: Highlight | undefined): boolean {
  return selection?.kind === "incident" || (selection?.kind === "trace" && selection.dimsOthers);
}

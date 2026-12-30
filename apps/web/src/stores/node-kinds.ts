import { create } from "zustand";
import type { CallEnds } from "../model/communication-event.ts";
import { addKinds, kindsOf, type NodeKinds } from "../model/node-kind.ts";
import type { Topology } from "../model/topology.ts";

type NodeKindsState = { kinds: NodeKinds };

/** サービスごとの種類。グラフの印と詳細の両方がここを参照する */
export const useNodeKinds = create<NodeKindsState>()(function initNodeKinds() {
  return { kinds: new Map() };
});

/** 今の通信も、過去から再生した通信も覚える */
export function recordKinds(ends: CallEnds): void {
  const { kinds } = useNodeKinds.getState();
  const next = addKinds(kinds, ends);
  if (next !== kinds) {
    useNodeKinds.setState({ kinds: next });
  }
}

/** 新しいスナップショットの種類に置き換える */
export function resetKinds(topology: Topology): void {
  useNodeKinds.setState({ kinds: kindsOf(topology) });
}

export function selectKinds(state: NodeKindsState): NodeKinds {
  return state.kinds;
}

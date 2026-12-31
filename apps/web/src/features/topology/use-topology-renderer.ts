import { useEffect } from "react";
import type { Highlight } from "../../model/highlight.ts";
import type { NodeKinds } from "../../model/node-kind.ts";
import type { Replay } from "../../model/replay.ts";
import type { Selection } from "../../model/selection.ts";
import { setShownGraph } from "../../stores/shown-graph.ts";
import type { GraphSource } from "../../transport/graph-source.ts";
import { type RendererState, useRenderer } from "./use-renderer.ts";

type RendererView = {
  selection: Highlight | undefined;
  replay: Replay | undefined;
  kinds: NodeKinds;
  /** 選んでいるノード。パネルに隠れないようにする */
  pickedId: string | undefined;
  /** 画面の中央に出すノード。同じノードでも、渡すたびに新しい値にする */
  target: { id: string } | undefined;
  onSelectionChange: (selection: Selection | undefined) => void;
};

/**
 * host に作った描画へ、供給元のトポロジーと通信イベントを流し込む。
 * renderer の生成・供給元の購読・選択と再生の反映を別々の effect に分け、props の変化で WebGL を作り直さない。
 */
export function useTopologyRenderer(
  host: React.RefObject<HTMLDivElement | null>,
  source: GraphSource,
  { selection, replay, kinds, pickedId, target, onSelectionChange }: RendererView,
): RendererState {
  const state = useRenderer(host, onSelectionChange);
  const { renderer } = state;

  useEffect(
    function shareGraph() {
      setShownGraph(renderer?.graph);
      return function stopSharing() {
        setShownGraph(undefined);
      };
    },
    [renderer],
  );
  useEffect(
    function applySelection() {
      renderer?.setSelection(selection);
    },
    [renderer, selection],
  );

  useEffect(
    function applyReplay() {
      renderer?.traffic.play(replay);
    },
    [renderer, replay],
  );

  useEffect(
    function keepPickedVisible() {
      renderer?.view.pick(pickedId);
    },
    [renderer, pickedId],
  );
  useEffect(
    function showTarget() {
      if (target !== undefined) {
        renderer?.view.show(target.id);
      }
    },
    [renderer, target],
  );
  useEffect(
    function applyKinds() {
      renderer?.setKinds(kinds);
    },
    [renderer, kinds],
  );

  useEffect(
    function connectSource() {
      if (renderer === undefined) {
        return;
      }
      // トポロジーも React の state を経由させずに渡す。state を挟むと、スナップショットの直後に届いた
      // イベントが反映前の古いグラフに描かれ、遅れて来たトポロジーのリセットで消えてしまう
      const { traffic } = renderer;
      const stopTopology = source.subscribeTopology(renderer.setTopology.bind(renderer));
      const stopEvents = source.subscribeEvents(traffic.emit.bind(traffic));
      const stopRoutes = source.subscribeRoutes(renderer.include);
      const stopJumps = source.subscribeJumps(traffic.clearShown.bind(traffic));
      return function disconnectSource() {
        stopJumps();
        stopRoutes();
        stopEvents();
        stopTopology();
      };
    },
    [renderer, source],
  );

  return state;
}

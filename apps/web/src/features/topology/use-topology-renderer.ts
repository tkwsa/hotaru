import { useEffect, useEffectEvent, useState } from "react";
import { TopologyRenderer } from "../../engine/renderer.ts";
import type { Replay } from "../../model/replay.ts";
import type { Highlight, Selection } from "../../model/selection.ts";
import type { GraphSource } from "../../transport/graph-source.ts";

type RendererView = {
  selection: Highlight | undefined;
  replay: Replay | undefined;
  onSelectionChange: (selection: Selection | undefined) => void;
};
type RendererState = { renderer: TopologyRenderer | undefined; initError: string | undefined };

/**
 * host に PixiJS の描画を作り、供給元のトポロジーと通信イベントを流し込む。
 * renderer の生成・供給元の購読・選択と再生の反映を別々の effect に分け、props の変化で WebGL を作り直さない。
 */
export function useTopologyRenderer(
  host: React.RefObject<HTMLDivElement | null>,
  source: GraphSource,
  { selection, replay, onSelectionChange }: RendererView,
): RendererState {
  const onSelect = useEffectEvent(onSelectionChange);
  const [renderer, setRenderer] = useState<TopologyRenderer>();
  const [initError, setInitError] = useState<string>();

  useEffect(
    function createRenderer() {
      const element = host.current;
      if (element === null) {
        return;
      }
      let disposed = false;
      let created: TopologyRenderer | undefined;
      TopologyRenderer.create(element, { onSelect }).then(
        function adopt(instance) {
          if (disposed) {
            instance.destroy();
            return;
          }
          created = instance;
          setRenderer(instance);
        },
        function reportInitError(error: Error) {
          if (disposed) {
            return;
          }
          console.error("Failed to initialize the renderer", error);
          setInitError(error.message);
        },
      );
      return function destroyRenderer() {
        disposed = true;
        created?.destroy();
        setRenderer(undefined);
      };
    },
    [host],
  );

  useEffect(
    function applySelection() {
      renderer?.setSelection(selection);
    },
    [renderer, selection],
  );

  useEffect(
    function applyReplay() {
      renderer?.setReplay(replay);
    },
    [renderer, replay],
  );

  useEffect(
    function connectSource() {
      if (renderer === undefined) {
        return;
      }
      // トポロジーも React の state を経由させずに渡す。state を挟むと、スナップショットの直後に届いた
      // イベントが反映前の古いグラフに描かれ、遅れて来たトポロジーのリセットで消えてしまう
      const stopTopology = source.subscribeTopology(renderer.setTopology.bind(renderer));
      const stopEvents = source.subscribeEvents(renderer.emit.bind(renderer));
      const stopRoutes = source.subscribeRoutes(renderer.include);
      const stopJumps = source.subscribeJumps(renderer.clearTraffic.bind(renderer));
      return function disconnectSource() {
        stopJumps();
        stopRoutes();
        stopEvents();
        stopTopology();
      };
    },
    [renderer, source],
  );

  return { renderer, initError };
}

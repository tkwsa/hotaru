import { useEffect, useEffectEvent, useState } from "react";
import type { LayoutState } from "../../engine/first-layout.ts";
import { TopologyRenderer } from "../../engine/renderer.ts";
import type { Selection } from "../../model/selection.ts";
import { setShownGraph } from "../../stores/shown-graph.ts";
import { coversOver } from "./covers.ts";

export type RendererState = {
  renderer: TopologyRenderer | undefined;
  initError: string | undefined;
  layoutState: LayoutState;
};

/** host に PixiJS の描画を作り、画面から消えるときに片付ける */
export function useRenderer(
  host: React.RefObject<HTMLDivElement | null>,
  onSelectionChange: (selection: Selection | undefined) => void,
): RendererState {
  const onSelect = useEffectEvent(onSelectionChange);
  const [renderer, setRenderer] = useState<TopologyRenderer>();
  const [layoutState, setLayoutState] = useState<LayoutState>("ready");
  const [initError, setInitError] = useState<string>();

  useEffect(
    function createRenderer() {
      const element = host.current;
      if (element === null) {
        return;
      }
      let disposed = false;
      let created: TopologyRenderer | undefined;
      TopologyRenderer.create(element, {
        onSelect,
        onLayoutChange: setLayoutState,
        covers: coversOver(element),
      }).then(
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
        setLayoutState("ready");
      };
    },
    [host],
  );

  useEffect(
    function shareGraph() {
      setShownGraph(renderer?.graph);
      return function stopSharing() {
        setShownGraph(undefined);
      };
    },
    [renderer],
  );

  return { renderer, initError, layoutState };
}

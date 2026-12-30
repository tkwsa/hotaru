import { useEffect, useEffectEvent, useState } from "react";
import { TopologyRenderer } from "../../engine/renderer.ts";
import type { Selection } from "../../model/selection.ts";

export type RendererState = {
  renderer: TopologyRenderer | undefined;
  initError: string | undefined;
  /** 最初の配置が決まるのを待っている */
  isArranging: boolean;
};

/** host に PixiJS の描画を作り、画面から消えるときに片付ける */
export function useRenderer(
  host: React.RefObject<HTMLDivElement | null>,
  onSelectionChange: (selection: Selection | undefined) => void,
): RendererState {
  const onSelect = useEffectEvent(onSelectionChange);
  const [renderer, setRenderer] = useState<TopologyRenderer>();
  const [isArranging, setIsArranging] = useState(false);
  const [initError, setInitError] = useState<string>();

  useEffect(
    function createRenderer() {
      const element = host.current;
      if (element === null) {
        return;
      }
      let disposed = false;
      let created: TopologyRenderer | undefined;
      TopologyRenderer.create(element, { onSelect, onWaitingChange: setIsArranging }).then(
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
        setIsArranging(false);
      };
    },
    [host],
  );

  return { renderer, initError, isArranging };
}

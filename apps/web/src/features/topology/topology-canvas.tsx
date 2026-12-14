import { useEffect, useEffectEvent, useRef, useState } from "react";
import { TopologyRenderer } from "../../engine/renderer.ts";
import type { SubscribeCommunicationEvents } from "../../model/communication-event.ts";
import type { Selection } from "../../model/selection.ts";
import type { Topology } from "../../model/topology.ts";

type TopologyCanvasProps = {
  topology: Topology;
  subscribe: SubscribeCommunicationEvents;
  selection: Selection | undefined;
  onSelectionChange: (selection: Selection | undefined) => void;
};

/**
 * PixiJS の描画領域を React に載せる。描画そのものは TopologyRenderer に任せる。
 * renderer の生成・トポロジー反映・イベント購読・選択の反映を別々の effect に分け、props の変化で WebGL を作り直さない。
 */
export function TopologyCanvas({
  topology,
  subscribe,
  selection,
  onSelectionChange,
}: TopologyCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const onSelect = useEffectEvent(onSelectionChange);
  const [renderer, setRenderer] = useState<TopologyRenderer>();
  const [initError, setInitError] = useState<string>();

  useEffect(() => {
    const host = hostRef.current;
    if (host === null) return;

    let disposed = false;
    let created: TopologyRenderer | undefined;
    TopologyRenderer.create(host, { onSelect }).then(
      (instance) => {
        if (disposed) {
          instance.destroy();
          return;
        }
        created = instance;
        setRenderer(instance);
      },
      (error: Error) => {
        if (disposed) return;
        console.error("Failed to initialize the renderer", error);
        setInitError(error.message);
      },
    );

    return () => {
      disposed = true;
      created?.destroy();
      setRenderer(undefined);
    };
  }, []);

  useEffect(() => {
    renderer?.setTopology(topology);
  }, [renderer, topology]);

  useEffect(() => {
    renderer?.setSelection(selection);
  }, [renderer, selection]);

  useEffect(() => {
    if (renderer === undefined) return;
    return subscribe((event) => renderer.emit(event));
  }, [renderer, subscribe]);

  return (
    <div className="topology-canvas">
      <div ref={hostRef} className="topology-canvas-host" />
      {initError !== undefined && (
        <p className="topology-canvas-error">描画を初期化できなかった: {initError}</p>
      )}
      {renderer !== undefined && (
        <button type="button" className="fit-button" onClick={() => renderer.fitToView()}>
          全体を表示
        </button>
      )}
    </div>
  );
}

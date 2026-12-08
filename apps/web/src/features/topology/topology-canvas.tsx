import { useEffect, useRef, useState } from "react";
import { TopologyRenderer } from "../../engine/renderer.ts";
import type { SubscribeCommunicationEvents } from "../../model/communication-event.ts";
import type { Topology } from "../../model/topology.ts";

type TopologyCanvasProps = {
  topology: Topology;
  subscribe: SubscribeCommunicationEvents;
};

/**
 * PixiJS の描画領域を React に載せる。描画そのものは TopologyRenderer に任せる。
 * renderer の生成・トポロジー反映・イベント購読を別々の effect に分け、props の変化で WebGL を作り直さない。
 */
export function TopologyCanvas({ topology, subscribe }: TopologyCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [renderer, setRenderer] = useState<TopologyRenderer>();

  useEffect(() => {
    const host = hostRef.current;
    if (host === null) return;

    let disposed = false;
    let created: TopologyRenderer | undefined;
    void TopologyRenderer.create(host).then((instance) => {
      if (disposed) {
        instance.destroy();
        return;
      }
      created = instance;
      setRenderer(instance);
    });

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
    if (renderer === undefined) return;
    return subscribe((event) => renderer.emit(event));
  }, [renderer, subscribe]);

  return <div ref={hostRef} className="topology-canvas" />;
}

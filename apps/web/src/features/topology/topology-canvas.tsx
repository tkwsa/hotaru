import { useEffect, useEffectEvent, useRef, useState } from "react";
import { type RenderStats, TopologyRenderer } from "../../engine/renderer.ts";
import type { CommunicationSource } from "../../model/communication-source.ts";
import type { Selection } from "../../model/selection.ts";
import { useMessages } from "../../stores/locale.ts";

type TopologyCanvasProps = {
  source: CommunicationSource;
  selection: Selection | undefined;
  onSelectionChange: (selection: Selection | undefined) => void;
  /** フレームレートと光の玉の数を表示する（`?stats`） */
  showStats?: boolean;
};

const STATS_INTERVAL_MS = 500;

/**
 * PixiJS の描画領域を React に載せる。描画そのものは TopologyRenderer に任せる。
 * renderer の生成・供給元の購読・選択の反映を別々の effect に分け、props の変化で WebGL を作り直さない。
 */
export function TopologyCanvas({
  source,
  selection,
  onSelectionChange,
  showStats = false,
}: TopologyCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const onSelect = useEffectEvent(onSelectionChange);
  const [renderer, setRenderer] = useState<TopologyRenderer>();
  const [initError, setInitError] = useState<string>();
  const [stats, setStats] = useState<RenderStats>();
  const t = useMessages();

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
    renderer?.setSelection(selection);
  }, [renderer, selection]);

  useEffect(() => {
    if (renderer === undefined || !showStats) return;
    const timer = setInterval(() => setStats(renderer.stats()), STATS_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [renderer, showStats]);

  useEffect(() => {
    if (renderer === undefined) return;
    // トポロジーも React の state を経由させずに渡す。state を挟むと、スナップショットの直後に届いた
    // イベントが反映前の古いグラフに描かれ、遅れて来たトポロジーのリセットで消えてしまう
    const stopTopology = source.subscribeTopology((topology) => renderer.setTopology(topology));
    const stopEvents = source.subscribeEvents((event) => renderer.emit(event));
    return () => {
      stopEvents();
      stopTopology();
    };
  }, [renderer, source]);

  return (
    <div className="topology-canvas">
      <div ref={hostRef} className="topology-canvas-host" />
      {initError !== undefined && (
        <p className="topology-canvas-error">{t.canvas.initError(initError)}</p>
      )}
      {stats !== undefined && (
        <output className="render-stats">
          {t.canvas.renderStats(Math.round(stats.fps), stats.particles)}
        </output>
      )}
      {renderer !== undefined && (
        <button type="button" className="fit-button" onClick={() => renderer.fitToView()}>
          {t.canvas.fitToView}
        </button>
      )}
    </div>
  );
}

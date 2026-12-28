import { useRef } from "react";
import type { CommunicationSource } from "../../model/communication-source.ts";
import type { Replay } from "../../model/replay.ts";
import type { Highlight, Selection } from "../../model/selection.ts";
import { useMessages } from "../../stores/locale.ts";
import { useRenderStats } from "./use-render-stats.ts";
import { useTopologyRenderer } from "./use-topology-renderer.ts";

type TopologyCanvasProps = {
  source: CommunicationSource;
  selection: Highlight | undefined;
  replay: Replay | undefined;
  onSelectionChange: (selection: Selection | undefined) => void;
  /** フレームレートと光の玉の数を表示する（`?stats`） */
  showStats?: boolean;
};

/** PixiJS の描画領域を React に載せる。描画そのものは TopologyRenderer に任せる */
export function TopologyCanvas({
  source,
  selection,
  replay,
  onSelectionChange,
  showStats = false,
}: TopologyCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const { renderer, initError } = useTopologyRenderer(hostRef, source, {
    selection,
    replay,
    onSelectionChange,
  });
  const stats = useRenderStats(renderer, showStats);
  const t = useMessages();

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
        <button
          type="button"
          className="fit-button"
          onClick={function fitToView() {
            renderer.fitToView();
          }}
        >
          {t.canvas.fitToView}
        </button>
      )}
    </div>
  );
}

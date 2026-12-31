import { useRef } from "react";
import type { Grouping } from "../../model/grouping.ts";
import type { Highlight } from "../../model/highlight.ts";
import type { NodeKinds } from "../../model/node-kind.ts";
import type { Replay } from "../../model/replay.ts";
import type { Selection } from "../../model/selection.ts";
import { useMessages } from "../../stores/locale.ts";
import { selectKinds, useNodeKinds } from "../../stores/node-kinds.ts";
import type { GraphSource } from "../../transport/graph-source.ts";
import { useGraphLook } from "./use-graph-look.ts";
import { useRenderStats } from "./use-render-stats.ts";
import { useSlowMarks } from "./use-slow-marks.ts";
import { useTopologyRenderer } from "./use-topology-renderer.ts";

/** ホストには種類が無い */
const HOST_KINDS: NodeKinds = new Map();

type TopologyCanvasProps = {
  source: GraphSource;
  grouping: Grouping;
  selection: Highlight | undefined;
  replay: Replay | undefined;
  /** 選んでいるノード */
  pickedId: string | undefined;
  /** 画面の中央に出すノード */
  target: { id: string } | undefined;
  onSelectionChange: (selection: Selection | undefined) => void;
  /** フレームレートと光の玉の数を表示する（`?stats`） */
  showStats?: boolean;
};

/** PixiJS の描画領域を React に載せる。描画そのものは TopologyRenderer に任せる */
export function TopologyCanvas({
  source,
  grouping,
  selection,
  replay,
  pickedId,
  target,
  onSelectionChange,
  showStats = false,
}: TopologyCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const kinds = useNodeKinds(selectKinds);
  const { renderer, initError, layoutState } = useTopologyRenderer(hostRef, source, {
    look: useGraphLook(grouping),
    selection,
    replay,
    pickedId,
    target,
    kinds: grouping === "service" ? kinds : HOST_KINDS,
    onSelectionChange,
  });
  useSlowMarks(renderer, grouping);
  const stats = useRenderStats(renderer, showStats);
  const t = useMessages();

  return (
    <div className="topology-canvas">
      <div ref={hostRef} className="topology-canvas-host" />
      <p role="status" className="topology-canvas-note">
        {layoutState !== "ready" && t.canvas[layoutState]}
      </p>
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
            renderer.view.fit();
          }}
        >
          {t.canvas.fitToView}
        </button>
      )}
    </div>
  );
}

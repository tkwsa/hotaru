import type { Bounds } from "./camera.ts";
import { countReadable, fitFocused } from "./focus-fit.ts";
import { nodeBounds } from "./node-bounds.ts";
import { type Covers, fitAround, revealIn } from "./panel-covers.ts";
import type { ViewCamera } from "./view-camera.ts";

/** 全体を収めてもこの大きさで出せるなら、名前を読むのに困らないので寄らない */
const COMFORTABLE_SCALE = 0.9;

/**
 * 全ノード（boxes）を画面に収める。それでは名前が小さいか、調べているノード（focused）が
 * パネルに隠れるときは、focused だけを、隠れない所に大きく出す
 */
export function fitGraph(
  camera: ViewCamera,
  boxes: ReadonlyMap<string, Bounds>,
  focused: ReadonlySet<string>,
  covers: Covers,
): void {
  const everything = [...boxes.values()];
  const whole = nodeBounds(everything);
  if (whole === undefined) {
    return;
  }
  fitAround(camera, whole, everything, covers.fixed());
  const nodes: Bounds[] = [];
  for (const id of focused) {
    const box = boxes.get(id);
    if (box !== undefined) {
      nodes.push(box);
    }
  }
  const bounds = nodeBounds(nodes);
  if (bounds === undefined) {
    return;
  }
  const panels = covers.all();
  const isComfortable = camera.scale >= COMFORTABLE_SCALE;
  if (isComfortable) {
    revealIn(camera, bounds, panels);
  }
  const shown = countReadable(camera, nodes, panels);
  if (isComfortable && shown === nodes.length) {
    return;
  }
  fitFocused(camera, nodes, bounds, panels);
  if (isComfortable && countReadable(camera, nodes, panels) <= shown) {
    // 寄っても見えるものが増えないなら、動かさない
    fitAround(camera, whole, everything, covers.fixed());
  }
}

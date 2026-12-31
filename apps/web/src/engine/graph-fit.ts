import type { Bounds } from "./camera.ts";
import { nodeBounds } from "./node-bounds.ts";
import { type Covers, centerIn, fitAround } from "./panel-covers.ts";
import { MIN_READABLE_SCALE, type ViewCamera } from "./view-camera.ts";

/** 全体を収めてもこの大きさで出せるなら、名前を読むのに困らないので寄らない */
const COMFORTABLE_SCALE = 0.9;
/** 寄るときの大きさの上限 */
const FOCUS_MAX_SCALE = 1;

type Focus = {
  /** 調べているノード */
  focused: ReadonlySet<string>;
  /** そのうち、選んだノード */
  pickedId: string | undefined;
};

/**
 * 全ノードを画面に収める。それでは名前が小さいときに、調べているノードだけを収めて大きく出す。
 * それも多くて大きくならなければ、選んだノードを中央に出す
 */
export function fitGraph(
  camera: ViewCamera,
  boxes: ReadonlyMap<string, Bounds>,
  { focused, pickedId }: Focus,
  covers: Covers,
): void {
  const all = [...boxes.values()];
  const whole = nodeBounds(all);
  if (whole !== undefined) {
    fitAround(camera, whole, all, covers.fixed());
  }
  const shown: Bounds[] = [];
  for (const [id, box] of boxes) {
    if (focused.has(id)) {
      shown.push(box);
    }
  }
  const bounds = nodeBounds(shown);
  if (bounds === undefined || camera.scale >= COMFORTABLE_SCALE) {
    return;
  }
  fitAround(camera, bounds, shown, covers.all(), FOCUS_MAX_SCALE);
  const picked = pickedId === undefined ? undefined : boxes.get(pickedId);
  if (picked !== undefined && camera.scale < MIN_READABLE_SCALE) {
    centerIn(camera, picked, covers.all());
    // 利用者が動かしたわけではないので、選択が無くなれば全体表示に戻す
    camera.movedByUser = false;
  }
}

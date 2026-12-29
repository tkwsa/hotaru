import type { Viewport } from "./camera.ts";

/** 呼び出し元から呼び出し先へ、図をどちら向きに並べるか */
export type LayoutDirection = "RIGHT" | "DOWN";

/** スマホの幅。styles/compact.css の境目と合わせる */
const NARROW_WIDTH = 640;
/** 狭い画面でも、高さに対してこれより横長なら左から右に並べたほうが大きく出せる */
const WIDE_RATIO = 2;
const PADDING = 48;
const NARROW_PADDING = 16;

/** 狭い画面では、横に長い図が小さく縮んで読めなくなるので、上から下に並べる */
export function directionFor({ width, height }: Viewport): LayoutDirection {
  return width <= NARROW_WIDTH && width < height * WIDE_RATIO ? "DOWN" : "RIGHT";
}

/** 図全体を画面に収めるときの、まわりの余白 */
export function fitPadding({ width }: Viewport): number {
  return width <= NARROW_WIDTH ? NARROW_PADDING : PADDING;
}

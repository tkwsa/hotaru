const WHEEL_ZOOM_SENSITIVITY = 0.0015;
const WHEEL_LINE_HEIGHT = 16;

/** ホイールを回した量を、拡大の倍率にする */
export function wheelZoomFactor({ deltaMode, deltaY }: WheelEvent): number {
  const pixels = deltaMode === WheelEvent.DOM_DELTA_LINE ? deltaY * WHEEL_LINE_HEIGHT : deltaY;
  return Math.exp(-pixels * WHEEL_ZOOM_SENSITIVITY);
}

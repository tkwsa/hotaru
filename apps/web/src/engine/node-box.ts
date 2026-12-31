import type { Graphics } from "pixi.js";
import type { NodeShape } from "./node-border.ts";
import { themeColor } from "./theme.ts";

const FILL = themeColor("surface");
const STROKE_WIDTH = 2;
const DASH = 8;
const DASH_GAP = 6;

type BoxStyle = { color: string; alpha: number; isDashed: boolean };

/** ノードの四角形を描き直す。下の線が透けないよう、塗りは薄くしない */
export function drawBox(
  box: Graphics,
  shape: NodeShape,
  { color, alpha, isDashed }: BoxStyle,
): void {
  const { width, height, radius } = shape;
  box
    .clear()
    .roundRect(-width / 2, -height / 2, width, height, radius)
    .fill({ color: FILL });
  if (isDashed) {
    traceDashes(box, shape);
  }
  box.stroke({ width: STROKE_WIDTH, color, alpha });
}

/** 角丸の四角形の外周を点線でなぞる。角は 1 つの点にする */
function traceDashes(box: Graphics, { width, height, radius }: NodeShape): void {
  const cornerX = width / 2 - radius;
  const cornerY = height / 2 - radius;
  for (const side of [-1, 1]) {
    for (const [start, end] of dashesAlong(cornerX * 2)) {
      box.moveTo(start, (side * height) / 2).lineTo(end, (side * height) / 2);
    }
    for (const [start, end] of dashesAlong(cornerY * 2)) {
      box.moveTo((side * width) / 2, start).lineTo((side * width) / 2, end);
    }
  }
  for (let quarter = 0; quarter < 4; quarter++) {
    const from = (quarter * Math.PI) / 2;
    const x = quarter === 0 || quarter === 3 ? cornerX : -cornerX;
    const y = quarter < 2 ? cornerY : -cornerY;
    box
      .moveTo(x + Math.cos(from) * radius, y + Math.sin(from) * radius)
      .arc(x, y, radius, from, from + Math.PI / 2);
  }
}

/** 長さ length の辺（中央が 0）に並べる点の、始まりと終わり。両端は隙間にする */
function dashesAlong(length: number): [number, number][] {
  const count = Math.max(0, Math.floor((length - DASH_GAP) / (DASH + DASH_GAP)));
  const gap = (length - count * DASH) / (count + 1);
  const dashes: [number, number][] = [];
  for (let i = 0; i < count; i++) {
    const start = -length / 2 + gap + i * (DASH + gap);
    dashes.push([start, start + DASH]);
  }
  return dashes;
}

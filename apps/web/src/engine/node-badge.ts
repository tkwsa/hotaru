import type { Graphics } from "pixi.js";
import type { PeerKind } from "../model/node-kind.ts";
import { themeColor } from "./theme.ts";

const BADGE_RADIUS = 11;
const BADGE_FILL = themeColor("background");
const BADGE_STROKE = themeColor("secondary");
const GLYPH_COLOR = themeColor("foreground");

/** 種類の印を描き直す。原点を中心にした丸の中に絵を入れる。普通のサービスには付けない */
export function drawBadge(graphics: Graphics, kind: PeerKind | undefined): void {
  graphics.clear();
  if (kind === undefined) {
    return;
  }
  graphics
    .circle(0, 0, BADGE_RADIUS)
    .fill({ color: BADGE_FILL })
    .stroke({ width: 1.5, color: BADGE_STROKE });
  GLYPHS[kind](graphics);
}

const LINE = { width: 1.5, color: GLYPH_COLOR };

const GLYPHS: Record<PeerKind, (graphics: Graphics) => void> = {
  /** 円柱 */
  database(graphics) {
    graphics.ellipse(0, -4, 5, 2).stroke(LINE);
    graphics.moveTo(-5, -4).lineTo(-5, 4).stroke(LINE);
    graphics.moveTo(5, -4).lineTo(5, 4).stroke(LINE);
    graphics.moveTo(-5, 4).quadraticCurveTo(0, 8, 5, 4).stroke(LINE);
  },
  /** 稲妻 */
  cache(graphics) {
    graphics.poly([1, -7, -4, 1, 0, 1, -1, 7, 4, -1, 0, -1]).fill({ color: GLYPH_COLOR });
  },
  /** 封筒 */
  messaging(graphics) {
    graphics.rect(-6, -4, 12, 8).stroke(LINE);
    graphics.moveTo(-6, -4).lineTo(0, 1).lineTo(6, -4).stroke(LINE);
  },
  /** はてな */
  unreported(graphics) {
    graphics.moveTo(-3, -3).bezierCurveTo(-3, -8, 4, -7, 3, -3).stroke(LINE);
    graphics.moveTo(3, -3).quadraticCurveTo(2, -1, 0, 0).lineTo(0, 2).stroke(LINE);
    graphics.circle(0, 5.5, 1).fill({ color: GLYPH_COLOR });
  },
};

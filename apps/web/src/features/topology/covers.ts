import type { Bounds } from "../../engine/camera.ts";
import type { Covers } from "../../engine/framing.ts";

const FIXED_PANELS = ".hud";
const ALL_PANELS = ".hud, .detail, .incident";

/** 図の上に重なるパネルを、いま画面に出ている位置から測る */
export function coversOver(host: HTMLElement): Covers {
  return {
    fixed: measure.bind(undefined, host, FIXED_PANELS),
    all: measure.bind(undefined, host, ALL_PANELS),
  };
}

function measure(host: HTMLElement, selector: string): Bounds[] {
  const origin = host.getBoundingClientRect();
  const covers: Bounds[] = [];
  for (const panel of document.querySelectorAll(selector)) {
    const { left, top, right, bottom } = panel.getBoundingClientRect();
    covers.push({
      minX: left - origin.left,
      minY: top - origin.top,
      maxX: right - origin.left,
      maxY: bottom - origin.top,
    });
  }
  return covers;
}

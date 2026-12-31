import type { Bounds } from "../../engine/camera.ts";
import type { Covers } from "../../engine/panel-covers.ts";

const FIXED_PANELS = ".hud";
const ALL_PANELS = ".hud, .detail, .incident, .fit-button";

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
  for (const panel of document.querySelectorAll<HTMLElement>(selector)) {
    const { left, top, right, bottom } = fullRect(panel);
    covers.push({
      minX: left - origin.left,
      minY: top - origin.top,
      maxX: right - origin.left,
      maxY: bottom - origin.top,
    });
  }
  return covers;
}

/** 詳細パネルは、ログやトレースが届くと伸びる。あとからノードを隠さないよう、いちばん伸びたときの範囲で測る */
function fullRect(panel: HTMLElement): DOMRect {
  if (!panel.classList.contains("detail")) {
    return panel.getBoundingClientRect();
  }
  const { height } = panel.style;
  // max-height で頭打ちになる。画面に描かれる前に戻すので、見た目は変わらない
  panel.style.height = "100vh";
  const rect = panel.getBoundingClientRect();
  panel.style.height = height;
  return rect;
}

import type { Graphics } from "pixi.js";
import type { SlowRoutes } from "../model/slow-routes.ts";
import { type EdgePath, vertexAt } from "./edge-path.ts";
import { type EdgeSource, pathOf } from "./edge-source.ts";
import { SLOW_COLOR } from "./status-colors.ts";

/** 線より太い帯にして下に敷く。選択や失敗で線の色が変わっても、遅いことが見える */
const BAND_STYLE = { width: 10, color: SLOW_COLOR, alpha: 0.55 };

const vertex = { x: 0, y: 0 };

function drawBand(layer: Graphics, path: EdgePath): void {
  vertexAt(path, 0, vertex);
  layer.moveTo(vertex.x, vertex.y);
  for (let i = 1; i <= path.route.length + 1; i++) {
    vertexAt(path, i, vertex);
    layer.lineTo(vertex.x, vertex.y);
  }
  layer.stroke(BAND_STYLE);
}

/** 普段より遅い経路に帯を敷く */
export function drawSlowEdges(layer: Graphics, source: EdgeSource, slow: SlowRoutes): void {
  layer.clear();
  for (const edge of slow.values()) {
    const path = pathOf(source, edge);
    if (path !== undefined) {
      drawBand(layer, path);
    }
  }
}

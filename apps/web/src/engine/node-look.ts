import type { NodeEmphasis } from "../model/selection.ts";
import { SELECTION_COLOR, SLOW_COLOR, STATUS_COLORS } from "./status-colors.ts";
import { themeColor } from "./theme.ts";

const NODE_STROKE = themeColor("secondary");
const STROKES: Record<NodeEmphasis, string> = {
  normal: NODE_STROKE,
  selected: SELECTION_COLOR,
  cause: STATUS_COLORS.error,
  dimmed: NODE_STROKE,
};
const DIMMED_ALPHA = 0.35;

/** 枠の色と濃さ。選択と障害の原因は、遅さより優先して示す */
export function lookOf(emphasis: NodeEmphasis, isSlow: boolean): { color: string; alpha: number } {
  const isMarked = emphasis === "selected" || emphasis === "cause";
  return {
    color: isSlow && !isMarked ? SLOW_COLOR : STROKES[emphasis],
    alpha: emphasis === "dimmed" ? DIMMED_ALPHA : 1,
  };
}

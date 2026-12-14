import type { Point } from "../model/topology.ts";

/** ノードを円周上に等間隔で並べる。先頭のノードを真上に置き、時計回りに配置する。 */
export function circularLayout(
  nodeIds: readonly string[],
  center: Point,
  radius: number,
): Map<string, Point> {
  const effectiveRadius = nodeIds.length === 1 ? 0 : radius;
  const step = (Math.PI * 2) / nodeIds.length;
  return new Map(
    nodeIds.map((id, index) => {
      const angle = -Math.PI / 2 + step * index;
      return [
        id,
        {
          x: center.x + Math.cos(angle) * effectiveRadius,
          y: center.y + Math.sin(angle) * effectiveRadius,
        },
      ];
    }),
  );
}

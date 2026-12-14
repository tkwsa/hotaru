const MIN_ANIMATION_MS = 600;
const MAX_ANIMATION_MS = 2400;
const MS_PER_DECADE = 400;

/**
 * 実際の通信時間からアニメーション時間を決める。
 * 数 ms の通信は目で追えないため、対数スケールで伸ばして一定範囲に収める。
 */
export function animationDurationMs(communicationMs: number): number {
  const safeMs = Math.max(0, communicationMs);
  const scaled = MIN_ANIMATION_MS + MS_PER_DECADE * Math.log10(1 + safeMs);
  return Math.min(MAX_ANIMATION_MS, scaled);
}

export function easeInOutCubic(t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  return clamped < 0.5 ? 4 * clamped ** 3 : 1 - (-2 * clamped + 2) ** 3 / 2;
}

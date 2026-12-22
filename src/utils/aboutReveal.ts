export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/**
 * Returns 0 when the portrait stage rests in the center of the viewport,
 * smoothly ramping to 1 as the stage scrolls upward past the top edge.
 */
export function computeScrollRevealProgress(
  stageTop: number,
  stageHeight: number,
  viewportHeight: number
): number {
  if (stageHeight <= 0 || viewportHeight <= 0) return 0;
  const startTop = viewportHeight * 0.12;
  const endTop = -stageHeight * 0.28;
  const raw = (startTop - stageTop) / (startTop - endTop);
  return smoothstep(raw);
}

/**
 * Radius large enough so a radial-gradient solid through 56% covers every corner
 * of the width x height stage from (originX, originY).
 */
export function computeFullRevealRadius(
  width: number,
  height: number,
  originX: number,
  originY: number
): number {
  const dx = Math.max(originX, width - originX);
  const dy = Math.max(originY, height - originY);
  return Math.hypot(dx, dy) / 0.54;
}

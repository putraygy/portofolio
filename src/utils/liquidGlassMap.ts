export interface ChromaticScales {
  r: number;
  g: number;
  b: number;
}

function clampByte(value: number): number {
  if (value <= 0) return 0;
  if (value >= 255) return 255;
  return value;
}

function stadiumSdf(px: number, py: number, hx: number, hy: number, r: number): number {
  const qx = Math.abs(px) - (hx - r);
  const qy = Math.abs(py) - (hy - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

/**
 * Generates an RGBA displacement map for a pill-shaped convex glass lens.
 * Red/Green encode inward refraction vectors around 128 (neutral).
 */
export function computeLiquidGlassDisplacement(width: number, height: number): Uint8ClampedArray {
  const w = Math.floor(width);
  const h = Math.floor(height);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
    return new Uint8ClampedArray(0);
  }

  const out = new Uint8ClampedArray(w * h * 4);
  const hx = w / 2;
  const hy = h / 2;
  const r = Math.min(hx, hy);
  const safeR = Math.max(1, r);
  const bevelWidth = Math.max(1, safeR * 0.78);
  const eps = 0.75;

  for (let y = 0; y < h; y += 1) {
    const py = y + 0.5 - hy;
    for (let x = 0; x < w; x += 1) {
      const px = x + 0.5 - hx;
      const sdf = stadiumSdf(px, py, hx, hy, r);

      const gx =
        stadiumSdf(px + eps, py, hx, hy, r) - stadiumSdf(px - eps, py, hx, hy, r);
      const gy =
        stadiumSdf(px, py + eps, hx, hy, r) - stadiumSdf(px, py - eps, hx, hy, r);
      const gLen = Math.hypot(gx, gy);

      let dx = 0;
      let dy = 0;

      if (gLen > 1e-6) {
        const nx = gx / gLen;
        const ny = gy / gLen;
        const edgeDist = Math.min(1, Math.max(0, -sdf) / bevelWidth);
        const strength = Math.pow(1 - edgeDist, 2.6);
        dx = -nx * strength;
        dy = -ny * strength;
      }

      const idx = (y * w + x) * 4;
      out[idx] = clampByte(Math.round(128 + dx * 127));
      out[idx + 1] = clampByte(Math.round(128 + dy * 127));
      out[idx + 2] = 128;
      out[idx + 3] = 255;
    }
  }

  return out;
}

/**
 * Computes per-channel SVG displacement scales tuned to the pill height.
 */
export function computeChromaticScales(height: number): ChromaticScales {
  const safeH = Number.isFinite(height) ? Math.max(24, height) : 24;
  return {
    r: Math.round(safeH * 0.42),
    g: Math.round(safeH * 0.34),
    b: Math.round(safeH * 0.26),
  };
}

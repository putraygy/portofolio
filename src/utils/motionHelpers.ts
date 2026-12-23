function clampValue(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function computePreloaderScale(loaded: number, total: number): number {
  if (!Number.isFinite(loaded) || !Number.isFinite(total) || total <= 0) {
    return 0;
  }
  return clampValue(loaded / total, 0, 1);
}

export function stepPreloaderProgress(
  current: number,
  target: number,
  elapsedMs: number,
  dtMs: number,
  minDurationMs = 950
): number {
  const cur = clampValue(current, 0, 100);
  if (!Number.isFinite(target) || !Number.isFinite(elapsedMs) || !Number.isFinite(dtMs)) {
    return cur;
  }
  const tgt = clampValue(target, 0, 100);
  const dt = clampValue(dtMs, 0, 50);
  const dur = Number.isFinite(minDurationMs) && minDurationMs > 0 ? minDurationMs : 950;
  const t = clampValue(elapsedMs / dur, 0, 1);

  // Quadratic ease-in-out envelope (0 -> 1)
  const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

  // Hold below 100% until real assets/fonts settle; unlock full sweep once ready
  const ceiling = tgt >= 100 ? 100 : Math.min(92, Math.max(tgt, 86));
  const goal = Math.min(ceiling, eased * 100);

  if (goal <= cur) {
    return cur;
  }

  const alpha = 1 - Math.exp(-0.018 * dt);
  const next = cur + (goal - cur) * alpha;

  if (tgt >= 100 && t >= 1 && 100 - next < 0.35) {
    return 100;
  }

  return clampValue(next, cur, 100);
}

export interface FolderTiltResult {
  px: number;
  py: number;
  specX: number;
  specY: number;
}

export function computeFolderTilt(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number }
): FolderTiltResult {
  if (
    !Number.isFinite(rect.width) ||
    !Number.isFinite(rect.height) ||
    rect.width <= 0 ||
    rect.height <= 0 ||
    !Number.isFinite(clientX) ||
    !Number.isFinite(clientY)
  ) {
    return { px: 0, py: 0, specX: 50, specY: 30 };
  }

  const nx = (clientX - rect.left) / rect.width;
  const ny = (clientY - rect.top) / rect.height;

  const px = clampValue(nx * 2 - 1, -1, 1);
  const py = clampValue(ny * 2 - 1, -1, 1);
  const specX = clampValue(nx * 100, 0, 100);
  const specY = clampValue(ny * 100, 0, 100);

  return { px, py, specX, specY };
}

export function computeTopoParallaxOffset(
  scrollY: number,
  viewportWidth: number,
  factor = 0.18
): number {
  if (
    !Number.isFinite(scrollY) ||
    !Number.isFinite(viewportWidth) ||
    !Number.isFinite(factor) ||
    viewportWidth <= 767 ||
    scrollY <= 0 ||
    factor <= 0
  ) {
    return 0;
  }

  return scrollY * factor;
}

const TOPO_SEED = 7;

function hash3d(ix: number, iy: number, iz: number): number {
  let n =
    Math.imul(ix, 374761393) +
    Math.imul(iy, 668265263) +
    Math.imul(iz, 1597334677) +
    Math.imul(TOPO_SEED, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function valueNoise3d(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const ux = fade(x - ix);
  const uy = fade(y - iy);
  const uz = fade(z - iz);

  const n000 = hash3d(ix, iy, iz);
  const n100 = hash3d(ix + 1, iy, iz);
  const n010 = hash3d(ix, iy + 1, iz);
  const n110 = hash3d(ix + 1, iy + 1, iz);
  const n001 = hash3d(ix, iy, iz + 1);
  const n101 = hash3d(ix + 1, iy, iz + 1);
  const n011 = hash3d(ix, iy + 1, iz + 1);
  const n111 = hash3d(ix + 1, iy + 1, iz + 1);

  const x00 = lerp(n000, n100, ux);
  const x10 = lerp(n010, n110, ux);
  const x01 = lerp(n001, n101, ux);
  const x11 = lerp(n011, n111, ux);

  return lerp(lerp(x00, x10, uy), lerp(x01, x11, uy), uz);
}

export function sampleTopoField(x: number, y: number, z: number): number {
  const o1 = valueNoise3d(x * 0.0032 + z * 0.04, y * 0.0032 - z * 0.025, z);
  const o2 = valueNoise3d(x * 0.0068 - z * 0.03, y * 0.0068 + 40, z * 1.45 + 17);
  return o1 * 0.72 + o2 * 0.28;
}

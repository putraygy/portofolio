// E2E Gate for m3-motion-choreography
// Verifies pure motion helpers, built CSS motion tokens/keyframes/reduced-motion rules,
// and real local HTTP serving of / and /project/:slug bundles.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { build } from 'esbuild';

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, 'dist');

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8',
};

describe('m3-motion-choreography: motionHelpers pure math utilities', () => {
  let helpers: {
    computePreloaderScale: (loaded: number, total: number) => number;
    stepPreloaderProgress: (
      current: number,
      target: number,
      elapsedMs: number,
      dtMs: number,
      minDurationMs?: number
    ) => number;
    computeFolderTilt: (
      clientX: number,
      clientY: number,
      rect: { left: number; top: number; width: number; height: number }
    ) => { px: number; py: number; specX: number; specY: number };
    computeTopoParallaxOffset: (
      scrollY: number,
      viewportWidth: number,
      factor?: number
    ) => number;
    sampleTopoField: (x: number, y: number, z: number) => number;
  };

  before(async () => {
    const bundled = await build({
      entryPoints: [path.join(ROOT, 'src/utils/motionHelpers.ts')],
      bundle: true,
      write: false,
      format: 'esm',
      platform: 'neutral',
    });

    const code = bundled.outputFiles[0].text;
    const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
    helpers = (await import(dataUrl)) as typeof helpers;
  });

  it('computePreloaderScale clamps progress to [0, 1] and guards invalid totals', () => {
    assert.equal(helpers.computePreloaderScale(0, 4), 0);
    assert.equal(helpers.computePreloaderScale(2, 4), 0.5);
    assert.equal(helpers.computePreloaderScale(4, 4), 1);
    assert.equal(helpers.computePreloaderScale(10, 4), 1);
    assert.equal(helpers.computePreloaderScale(-3, 4), 0);
    assert.equal(helpers.computePreloaderScale(2, 0), 0);
    assert.equal(helpers.computePreloaderScale(2, -5), 0);
    assert.equal(helpers.computePreloaderScale(Number.NaN, 4), 0);
    assert.equal(helpers.computePreloaderScale(2, Number.NaN), 0);
  });

  it('stepPreloaderProgress sweeps smoothly 0->100, holds when slow, and guards invalid inputs', () => {
    // 1. Fast load: simulates 60fps frames with target=100
    const dt = 16.67;
    let cur = 0;
    let elapsed = 0;
    let maxStep = 0;
    let frames = 0;

    while (cur < 100 && frames < 120) {
      elapsed += dt;
      const next = helpers.stepPreloaderProgress(cur, 100, elapsed, dt, 950);
      assert.ok(next >= cur, `Progress must be monotonic: ${next} < ${cur}`);
      assert.ok(next <= 100, `Progress must not exceed 100: ${next}`);
      maxStep = Math.max(maxStep, next - cur);
      cur = next;
      frames += 1;
    }

    assert.equal(cur, 100, 'Expected fast load sweep to reach exact 100');
    assert.ok(frames <= 75, `Expected sweep to finish within ~1.25s, took ${frames} frames`);
    assert.ok(maxStep <= 10, `Expected smooth single-frame step <= 10, got ${maxStep}`);

    // 2. Slow load: holds below 100 (<= 92) even past minDurationMs, then glides to 100
    let slowCur = 0;
    let slowElapsed = 0;
    for (let i = 0; i < 120; i += 1) {
      slowElapsed += dt;
      const next = helpers.stepPreloaderProgress(slowCur, 25, slowElapsed, dt, 950);
      assert.ok(next >= slowCur, `Slow progress must not regress: ${next} < ${slowCur}`);
      assert.ok(next <= 92, `Slow progress must hold <= 92 while target=25, got ${next}`);
      slowCur = next;
    }
    assert.ok(slowCur > 80 && slowCur <= 92, `Expected slow progress near hold ceiling, got ${slowCur}`);

    let releaseFrames = 0;
    while (slowCur < 100 && releaseFrames < 60) {
      slowElapsed += dt;
      slowCur = helpers.stepPreloaderProgress(slowCur, 100, slowElapsed, dt, 950);
      releaseFrames += 1;
    }
    assert.equal(slowCur, 100, 'Expected slow progress to reach 100 once target unlocks');

    // 3. Invalid input guards
    assert.equal(helpers.stepPreloaderProgress(40, 100, 500, 0), 40);
    assert.equal(helpers.stepPreloaderProgress(40, Number.NaN, 500, 16), 40);
    assert.equal(helpers.stepPreloaderProgress(Number.NaN, -10, -50, -5), 0);
  });

  it('computeFolderTilt normalizes center/corners, clamps out-of-bounds, and guards zero rects', () => {
    const rect = { left: 100, top: 200, width: 200, height: 100 };

    // Center
    assert.deepEqual(helpers.computeFolderTilt(200, 250, rect), {
      px: 0,
      py: 0,
      specX: 50,
      specY: 50,
    });

    // Top-left corner
    assert.deepEqual(helpers.computeFolderTilt(100, 200, rect), {
      px: -1,
      py: -1,
      specX: 0,
      specY: 0,
    });

    // Bottom-right corner
    assert.deepEqual(helpers.computeFolderTilt(300, 300, rect), {
      px: 1,
      py: 1,
      specX: 100,
      specY: 100,
    });

    // Out-of-bounds clamping
    assert.deepEqual(helpers.computeFolderTilt(-50, 999, rect), {
      px: -1,
      py: 1,
      specX: 0,
      specY: 100,
    });

    // Zero-size rect guard
    assert.deepEqual(
      helpers.computeFolderTilt(10, 20, { left: 0, top: 0, width: 0, height: 0 }),
      { px: 0, py: 0, specX: 50, specY: 30 }
    );
  });

  it('computeTopoParallaxOffset applies desktop factor, disables on mobile, and guards invalid inputs', () => {
    assert.equal(helpers.computeTopoParallaxOffset(200, 1280), 36);
    assert.equal(helpers.computeTopoParallaxOffset(100, 1280, 0.25), 25);
    assert.equal(helpers.computeTopoParallaxOffset(200, 767), 0);
    assert.equal(helpers.computeTopoParallaxOffset(200, 390), 0);
    assert.equal(helpers.computeTopoParallaxOffset(0, 1280), 0);
    assert.equal(helpers.computeTopoParallaxOffset(-100, 1280), 0);
    assert.equal(helpers.computeTopoParallaxOffset(200, 1280, 0), 0);
    assert.equal(helpers.computeTopoParallaxOffset(200, 1280, -0.1), 0);
    assert.equal(helpers.computeTopoParallaxOffset(Number.NaN, 1280), 0);
    assert.equal(helpers.computeTopoParallaxOffset(200, Number.POSITIVE_INFINITY), 0);
    assert.equal(helpers.computeTopoParallaxOffset(200, 1280, Number.NaN), 0);
  });

  it('sampleTopoField returns deterministic bounded values in [0, 1] and morphs over z', () => {
    const coords: Array<[number, number, number]> = [
      [0, 0, 0],
      [120, 80, 0],
      [640, 360, 0.25],
      [-240, -120, 1.5],
      [1280, 720, 3.75],
    ];

    for (const [x, y, z] of coords) {
      const value = helpers.sampleTopoField(x, y, z);
      assert.ok(Number.isFinite(value), `Expected finite noise at (${x}, ${y}, ${z})`);
      assert.ok(value >= 0 && value <= 1, `Expected noise in [0, 1], got ${value}`);
      assert.equal(helpers.sampleTopoField(x, y, z), value);
    }

    let changedCount = 0;
    for (let y = 0; y <= 600; y += 150) {
      for (let x = 0; x <= 900; x += 150) {
        const v0 = helpers.sampleTopoField(x, y, 0);
        const v1 = helpers.sampleTopoField(x, y, 0.6);
        if (Math.abs(v1 - v0) > 1e-4) changedCount += 1;
      }
    }
    assert.ok(changedCount > 0, 'Expected 3D noise field to morph across z=0 -> z=0.6');
  });
});

describe('m3-motion-choreography: Built CSS motion tokens, keyframes & HTTP smoke', () => {
  let server: http.Server;
  let baseUrl = '';

  before(async () => {
    const indexPath = path.join(DIST_DIR, 'index.html');
    assert.ok(fs.existsSync(indexPath), 'dist/index.html must exist (run npm run build first)');

    server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url ?? '/', 'http://127.0.0.1');
      const rawPath = decodeURIComponent(reqUrl.pathname);
      const safeRel = path
        .normalize(rawPath)
        .replace(/^(\.\.(\/|\\|$))+/, '')
        .replace(/^[/\\]+/, '');
      const candidate = path.join(DIST_DIR, safeRel);

      let fileToServe = indexPath;
      if (safeRel && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        fileToServe = candidate;
      }

      const ext = path.extname(fileToServe).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream' });
      fs.createReadStream(fileToServe).pipe(res);
    });

    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address();
    assert.ok(addr && typeof addr !== 'string');
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    server.closeAllConnections?.();
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('built CSS bundle contains required motion tokens, keyframes, glow, folder, and reduced-motion rules', () => {
    const assetsDir = path.join(DIST_DIR, 'assets');
    const cssFiles = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.css'));
    assert.ok(cssFiles.length > 0, 'Expected at least one CSS bundle in dist/assets');

    const css = cssFiles
      .map((f) => fs.readFileSync(path.join(assetsDir, f), 'utf8'))
      .join('\n');

    for (const token of ['--ease-spring', '--ease-snappy', '--ease-curtain']) {
      assert.ok(css.includes(token), `Built CSS missing motion token: ${token}`);
    }

    for (const kf of [
      'welcomeLoaderIn',
      'portfolioProjectShine',
      'idleSpiderPeek',
      'lightboxDialogIn',
      'heartPop',
    ]) {
      assert.ok(css.includes(kf), `Built CSS missing keyframe: ${kf}`);
    }

    assert.ok(css.includes('.border-glow-card'), 'Built CSS missing .border-glow-card');
    assert.ok(
      css.includes('.gf-root[data-entered'),
      'Built CSS missing .gf-root[data-entered assembly selector'
    );
    assert.ok(
      css.includes('prefers-reduced-motion'),
      'Built CSS missing prefers-reduced-motion rule'
    );
    assert.ok(
      css.includes('--media-parallax-y'),
      'Built CSS missing --media-parallax-y rule'
    );
    assert.ok(
      css.includes('.glass-surface--liquid'),
      'Built CSS missing .glass-surface--liquid rule'
    );
    assert.ok(
      css.includes('.liquid-glass-backdrop'),
      'Built CSS missing .liquid-glass-backdrop rule'
    );
  });

  it('serves / and /project/ud-surya-grafika-company-profile with reachable JS and CSS bundles', async () => {
    for (const route of ['/', '/project/ud-surya-grafika-company-profile']) {
      const res = await fetch(`${baseUrl}${route}`);
      assert.equal(res.status, 200, `Expected 200 for ${route}`);
      const html = await res.text();
      assert.match(html, /<div id="root">/);

      const assetRefs = Array.from(
        html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g),
        (m) => m[1]
      );
      assert.ok(assetRefs.length >= 2, `Expected built JS/CSS assets on ${route}`);

      for (const assetPath of assetRefs) {
        const assetRes = await fetch(`${baseUrl}${assetPath}`);
        assert.equal(assetRes.status, 200, `Expected 200 for asset ${assetPath}`);
      }
    }
  });
});

describe('liquidGlassMap pure SDF displacement and chromatic scale math', () => {
  let liquidGlass: {
    computeLiquidGlassDisplacement: (width: number, height: number) => Uint8ClampedArray;
    computeChromaticScales: (height: number) => { r: number; g: number; b: number };
  };

  before(async () => {
    const bundled = await build({
      entryPoints: [path.join(ROOT, 'src/utils/liquidGlassMap.ts')],
      bundle: true,
      write: false,
      format: 'esm',
      platform: 'neutral',
    });

    const code = bundled.outputFiles[0].text;
    const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
    liquidGlass = (await import(dataUrl)) as typeof liquidGlass;
  });

  it('returns empty array for invalid or non-positive dimensions', () => {
    assert.equal(liquidGlass.computeLiquidGlassDisplacement(0, 62).length, 0);
    assert.equal(liquidGlass.computeLiquidGlassDisplacement(460, 0).length, 0);
    assert.equal(liquidGlass.computeLiquidGlassDisplacement(-10, 62).length, 0);
    assert.equal(liquidGlass.computeLiquidGlassDisplacement(Number.NaN, 62).length, 0);
  });

  it('encodes symmetric inward convex lens vectors for a 460x62 pill', () => {
    const w = 460;
    const h = 62;
    const data = liquidGlass.computeLiquidGlassDisplacement(w, h);
    assert.equal(data.length, w * h * 4);

    for (let i = 0; i < data.length; i += 4) {
      assert.equal(data[i + 2], 128, 'Blue channel must stay neutral (128)');
      assert.equal(data[i + 3], 255, 'Alpha channel must stay opaque (255)');
    }

    const px = (x: number, y: number) => {
      const idx = (y * w + x) * 4;
      return { r: data[idx], g: data[idx + 1] };
    };

    const center = px(Math.floor(w / 2), Math.floor(h / 2));
    assert.equal(center.r, 128);
    assert.equal(center.g, 128);

    const topRim = px(Math.floor(w / 2), 1);
    const bottomRim = px(Math.floor(w / 2), h - 2);
    assert.ok(topRim.g > 128, `Expected top rim G > 128, got ${topRim.g}`);
    assert.ok(bottomRim.g < 128, `Expected bottom rim G < 128, got ${bottomRim.g}`);

    const leftCap = px(1, Math.floor(h / 2));
    const rightCap = px(w - 2, Math.floor(h / 2));
    assert.ok(leftCap.r > 128, `Expected left cap R > 128, got ${leftCap.r}`);
    assert.ok(rightCap.r < 128, `Expected right cap R < 128, got ${rightCap.r}`);
  });

  it('computeChromaticScales returns ordered RGB dispersion scales', () => {
    const scales = liquidGlass.computeChromaticScales(62);
    assert.ok(scales.r > scales.g && scales.g > scales.b && scales.b > 0);
    assert.deepEqual(scales, { r: 26, g: 21, b: 16 });
  });
});

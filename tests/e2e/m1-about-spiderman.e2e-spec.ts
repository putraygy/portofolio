// E2E Gate for m1-about-spiderman
// Verifies profile portrait references, removal of old assets, PNG IHDR dimensions & alpha parity,
// aboutReveal dual-interaction math helpers, and real HTTP serving of both layers from dist/.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { build } from 'esbuild';
import { profile } from '../../src/data/profile.ts';

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, 'public');
const DIST_DIR = path.join(ROOT, 'dist');

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function readPngHeader(filePath: string) {
  const buf = fs.readFileSync(filePath);
  assert.ok(buf.length >= 26, `PNG file too small: ${filePath}`);
  assert.ok(buf.subarray(0, 8).equals(PNG_SIGNATURE), `Invalid PNG signature: ${filePath}`);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const bitDepth = buf.readUInt8(24);
  const colorType = buf.readUInt8(25);
  return { width, height, bitDepth, colorType };
}

describe('m1-about-spiderman: Portrait cutout & full-body Spider-Man layer integrity', () => {
  it('profile points to profile-nobg.png and ironman-suit.png and old assets are removed', () => {
    assert.equal(profile.portraitMain, '/assets/profile-nobg.png');
    assert.equal(profile.portraitAlt, '/assets/ironman-suit.png');
    assert.equal(profile.aboutGreeting, "Hi, I'm");
    assert.equal(profile.aboutNameLines.length, 2);

    assert.equal(
      fs.existsSync(path.join(PUBLIC_DIR, 'assets/about-portrait.png')),
      false,
      'Old about-portrait.png must be removed'
    );
    assert.equal(
      fs.existsSync(path.join(PUBLIC_DIR, 'assets/about-spiderman.png')),
      false,
      'Old about-spiderman.png must be removed'
    );
  });

  it('both PNG files exist in public/assets with identical 720x900 RGBA headers', () => {
    const mainPath = path.join(PUBLIC_DIR, profile.portraitMain.replace(/^\//, ''));
    const spiderPath = path.join(PUBLIC_DIR, profile.portraitAlt.replace(/^\//, ''));

    assert.ok(fs.existsSync(mainPath), `Missing ${mainPath}`);
    assert.ok(fs.existsSync(spiderPath), `Missing ${spiderPath}`);

    const mainMeta = readPngHeader(mainPath);
    const spiderMeta = readPngHeader(spiderPath);

    assert.equal(mainMeta.width, 720, 'Expected portraitMain width 720');
    assert.equal(mainMeta.height, 900, 'Expected portraitMain height 900');
    assert.equal(spiderMeta.width, mainMeta.width, 'Spider-Man layer width must match base cutout');
    assert.equal(spiderMeta.height, mainMeta.height, 'Spider-Man layer height must match base cutout');
    assert.equal(mainMeta.colorType, 6, `portraitMain must be RGBA (got colorType=${mainMeta.colorType})`);
    assert.equal(spiderMeta.colorType, 6, `portraitAlt must be RGBA (got colorType=${spiderMeta.colorType})`);
  });
});

describe('m1-about-spiderman: aboutReveal dual hover/scroll math helpers', () => {
  let helpers: {
    clamp: (value: number, min: number, max: number) => number;
    smoothstep: (t: number) => number;
    computeScrollRevealProgress: (stageTop: number, stageHeight: number, viewportHeight: number) => number;
    computeFullRevealRadius: (width: number, height: number, originX: number, originY: number) => number;
  };

  before(async () => {
    const bundled = await build({
      entryPoints: [path.join(ROOT, 'src/utils/aboutReveal.ts')],
      bundle: true,
      write: false,
      format: 'esm',
      platform: 'neutral',
    });
    const code = bundled.outputFiles[0].text;
    const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
    helpers = (await import(dataUrl)) as typeof helpers;
  });

  it('computeScrollRevealProgress stays 0 at rest, rises monotonically, hits 1 past threshold, guards zero sizes', () => {
    const vh = 800;
    const sh = 460;
    assert.equal(helpers.computeScrollRevealProgress(0, 0, vh), 0);
    assert.equal(helpers.computeScrollRevealProgress(0, sh, 0), 0);

    // At rest in center (stageTop >= 0.12 * vh)
    assert.equal(helpers.computeScrollRevealProgress(220, sh, vh), 0);
    assert.equal(helpers.computeScrollRevealProgress(vh * 0.12, sh, vh), 0);

    // Monotonic progression while scrolling upward past top edge
    const p1 = helpers.computeScrollRevealProgress(40, sh, vh);
    const p2 = helpers.computeScrollRevealProgress(-20, sh, vh);
    const p3 = helpers.computeScrollRevealProgress(-80, sh, vh);
    assert.ok(p1 > 0 && p1 < p2 && p2 < p3 && p3 < 1, `Expected monotonic rise: ${p1}, ${p2}, ${p3}`);

    // Reaches full Spider-Man (1.0) once stageTop <= -0.28 * stageHeight
    assert.equal(helpers.computeScrollRevealProgress(-sh * 0.28, sh, vh), 1);
    assert.equal(helpers.computeScrollRevealProgress(-sh * 0.6, sh, vh), 1);
  });

  it('computeFullRevealRadius covers the farthest corner with solid-core margin (0.56)', () => {
    const w = 370;
    const h = 462.5;
    for (const [ox, oy] of [
      [w * 0.5, h * 0.44],
      [20, 20],
      [w - 15, h - 10],
    ]) {
      const r = helpers.computeFullRevealRadius(w, h, ox, oy);
      const maxCornerDist = Math.hypot(Math.max(ox, w - ox), Math.max(oy, h - oy));
      assert.ok(
        r * 0.56 >= maxCornerDist,
        `Expected solid-core radius (${(r * 0.56).toFixed(1)}) >= max corner (${maxCornerDist.toFixed(1)})`
      );
    }
  });
});

describe('m1-about-spiderman: Built dist/ serves transparent PNG assets over HTTP', () => {
  let server: http.Server;
  let baseUrl = '';

  before(async () => {
    assert.ok(fs.existsSync(path.join(DIST_DIR, 'index.html')), 'dist/index.html must exist (run npm run build first)');

    server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url ?? '/', 'http://127.0.0.1');
      const rawPath = decodeURIComponent(reqUrl.pathname);
      const safeRel = path.normalize(rawPath).replace(/^(\.\.(\/|\\|$))+/, '').replace(/^[/\\]+/, '');
      const candidate = path.join(DIST_DIR, safeRel);

      if (safeRel && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        const ext = path.extname(candidate).toLowerCase();
        const type = ext === '.png' ? 'image/png' : 'application/octet-stream';
        res.writeHead(200, { 'Content-Type': type });
        fs.createReadStream(candidate).pipe(res);
        return;
      }

      res.writeHead(404);
      res.end('Not Found');
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();
    assert.ok(addr && typeof addr !== 'string');
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    server.closeAllConnections?.();
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  });

  it('serves /assets/profile-nobg.png and /assets/ironman-suit.png with 200 image/png', async () => {
    for (const assetUrl of [profile.portraitMain, profile.portraitAlt]) {
      const res = await fetch(`${baseUrl}${assetUrl}`);
      assert.equal(res.status, 200, `Expected 200 for ${assetUrl}`);
      assert.match(res.headers.get('content-type') ?? '', /^image\/png/);
      const bytes = Buffer.from(await res.arrayBuffer());
      assert.ok(bytes.subarray(0, 8).equals(PNG_SIGNATURE), `Invalid served PNG signature for ${assetUrl}`);
    }
  });

  it('built CSS flattens redundant silhouette mask and disables nested masks on mobile/touch', () => {
    const assetsDir = path.join(DIST_DIR, 'assets');
    const cssFiles = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.css'));
    assert.ok(cssFiles.length > 0, 'Expected at least one CSS bundle in dist/assets');

    const css = cssFiles.map((f) => fs.readFileSync(path.join(assetsDir, f), 'utf8')).join('\n');

    assert.equal(
      css.includes('.about-portrait-silhouette-clip'),
      false,
      'Redundant .about-portrait-silhouette-clip wrapper must be removed'
    );
    assert.match(
      css,
      /\[data-spider-mode=(?:'|")?(?:hover|scroll)(?:'|")?\]\s+\.about-portrait-base/,
      'Expected .about-portrait-base radial mask to be scoped to [data-spider-mode]'
    );
    assert.match(
      css,
      /@media\s*\(max-width:\s*900px\)\s*,\s*\(hover:\s*none\)\s*,\s*\(pointer:\s*coarse\)\s*\{[^}]*mask-image:\s*none/,
      'Expected mobile/touch WebKit-safe rule disabling child mask-image'
    );
    assert.ok(
      css.includes('mobilePortraitBaseLoop'),
      'Expected mobilePortraitBaseLoop keyframe in built CSS'
    );
    assert.ok(
      css.includes('mobilePortraitIronLoop'),
      'Expected mobilePortraitIronLoop keyframe in built CSS'
    );
  });
});

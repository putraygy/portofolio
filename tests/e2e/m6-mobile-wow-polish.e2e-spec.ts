// E2E Gate for m6-mobile-wow-polish
// Verifies lanyard impulse/scroll-sway helpers, cipher/scroll/ripple helpers,
// MiniTerminal command engine, built CSS rules, and HTTP 200 serving of dist/.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { build } from 'esbuild';
import * as THREE from 'three';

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

async function bundleAndImport<T>(entryRel: string): Promise<T> {
  const bundled = await build({
    entryPoints: [path.join(ROOT, entryRel)],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'neutral',
  });
  const code = bundled.outputFiles[0].text;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
  return (await import(dataUrl)) as T;
}

describe('m6-mobile-wow-polish: Lanyard impulse & scroll sway helpers', () => {
  let phys: {
    createLanyardPhysics: (opts: {
      anchor: THREE.Vector3;
      strapLength: number;
      reducedMotion?: boolean;
    }) => {
      cardPos: THREE.Vector3;
      cardVel: THREE.Vector3;
      cardAngVel: THREE.Vector3;
      nodeVel: THREE.Vector3[];
      isDragging: boolean;
    };
    applyLanyardImpulse: (
      state: ReturnType<typeof phys.createLanyardPhysics>,
      vx: number,
      vy: number,
      angVelY?: number
    ) => void;
    computeScrollSwayImpulse: (deltaScrollY: number, dtMs: number) => number;
    stepLanyardPhysics: (state: ReturnType<typeof phys.createLanyardPhysics>, dt: number) => void;
  };

  before(async () => {
    phys = await bundleAndImport('src/components/lanyardPhysics.ts');
  });

  it('applyLanyardImpulse clamps extreme values, respects reducedMotion/isDragging, and stays finite', () => {
    const state = phys.createLanyardPhysics({
      anchor: new THREE.Vector3(0, 2.9, 0),
      strapLength: 2.3,
      reducedMotion: false,
    });
    const baseVx = state.cardVel.x;
    const baseVy = state.cardVel.y;
    const baseAngY = state.cardAngVel.y;

    phys.applyLanyardImpulse(state, 99, -99, 50);
    assert.ok(Math.abs(state.cardVel.x - (baseVx + 8)) < 1e-6);
    assert.ok(Math.abs(state.cardVel.y - (baseVy - 6)) < 1e-6);
    assert.ok(Math.abs(state.cardAngVel.y - (baseAngY + 6)) < 1e-6);

    const afterVx = state.cardVel.x;
    phys.applyLanyardImpulse(state, Number.NaN, 1, 1);
    assert.equal(state.cardVel.x, afterVx);

    state.isDragging = true;
    phys.applyLanyardImpulse(state, -4, 2, -2);
    assert.equal(state.cardVel.x, afterVx);

    state.isDragging = false;
    for (let i = 0; i < 60; i++) phys.stepLanyardPhysics(state, 1 / 60);
    assert.ok(Number.isFinite(state.cardPos.x) && Number.isFinite(state.cardPos.y));

    const reduced = phys.createLanyardPhysics({
      anchor: new THREE.Vector3(0, 2.9, 0),
      strapLength: 2.3,
      reducedMotion: true,
    });
    phys.applyLanyardImpulse(reduced, 3, -1, 2);
    assert.equal(reduced.cardVel.x, 0);
    assert.equal(reduced.cardAngVel.y, 0);
  });

  it('computeScrollSwayImpulse filters tiny deltas, invalid inputs, and clamps to [-1.6, 1.6]', () => {
    assert.equal(phys.computeScrollSwayImpulse(1, 16), 0);
    assert.equal(phys.computeScrollSwayImpulse(20, 0), 0);
    assert.equal(phys.computeScrollSwayImpulse(Number.NaN, 16), 0);
    const small = phys.computeScrollSwayImpulse(40, 16);
    assert.ok(small > 0 && small <= 1.6);
    assert.equal(phys.computeScrollSwayImpulse(5000, 10), 1.6);
    assert.equal(phys.computeScrollSwayImpulse(-5000, 10), -1.6);
  });
});

describe('m6-mobile-wow-polish: Motion helpers (cipher, scroll progress, topo ripples)', () => {
  let helpers: {
    computeCipherText: (target: string, progress: number, frameTick?: number) => string;
    computeScrollProgress: (scrollY: number, docHeight: number, viewportHeight: number) => number;
    sampleTopoRippleOffset: (
      x: number,
      y: number,
      nowMs: number,
      ripples: { x: number; y: number; startMs: number }[]
    ) => number;
  };

  before(async () => {
    helpers = await bundleAndImport('src/utils/motionHelpers.ts');
  });

  it('computeCipherText preserves length and whitespace, reveals prefix, finishes exactly at 1', () => {
    const target = 'Network & Linux';
    const start = helpers.computeCipherText(target, 0, 1);
    assert.equal(start.length, target.length);
    assert.equal(start[7], ' ');
    assert.equal(start[9], ' ');

    const mid = helpers.computeCipherText(target, 0.5, 3);
    const reveal = Math.floor(0.5 * target.length);
    assert.equal(mid.slice(0, reveal), target.slice(0, reveal));
    assert.equal(mid.length, target.length);

    assert.equal(helpers.computeCipherText(target, 1, 5), target);
    assert.equal(helpers.computeCipherText('', 0.4, 2), '');
  });

  it('computeScrollProgress clamps [0, 1] and guards short or invalid documents', () => {
    assert.equal(helpers.computeScrollProgress(0, 2000, 800), 0);
    assert.equal(helpers.computeScrollProgress(600, 2000, 800), 0.5);
    assert.equal(helpers.computeScrollProgress(1500, 2000, 800), 1);
    assert.equal(helpers.computeScrollProgress(-100, 2000, 800), 0);
    assert.equal(helpers.computeScrollProgress(200, 800, 800), 0);
    assert.equal(helpers.computeScrollProgress(200, 500, 800), 0);
    assert.equal(helpers.computeScrollProgress(Number.NaN, 2000, 800), 0);
  });

  it('sampleTopoRippleOffset pulses active rings, decays to 0 after TTL, and bounds amplitude', () => {
    const ripples = [{ x: 100, y: 100, startMs: 1000 }];
    assert.equal(helpers.sampleTopoRippleOffset(100, 100, 1200, []), 0);
    assert.equal(helpers.sampleTopoRippleOffset(100, 100, 900, ripples), 0);
    assert.equal(helpers.sampleTopoRippleOffset(100, 100, 2000, ripples), 0);

    let maxAbs = 0;
    for (let x = 100; x <= 260; x += 8) {
      const val = helpers.sampleTopoRippleOffset(x, 100, 1250, ripples);
      assert.ok(val >= -0.14 && val <= 0.14);
      maxAbs = Math.max(maxAbs, Math.abs(val));
    }
    assert.ok(maxAbs > 0.01, `Expected visible ripple amplitude, got ${maxAbs}`);
  });
});

describe('m6-mobile-wow-polish: MiniTerminal command engine', () => {
  let term: {
    QUICK_COMMANDS: readonly string[];
    executeTerminalCommand: (raw: string) => {
      lines: { kind: string; text: string }[];
      action?: { type: string; [key: string]: unknown };
      success?: boolean;
    };
  };

  before(async () => {
    term = await bundleAndImport('src/utils/terminalCommands.ts');
  });

  it('handles core commands, navigation, clear, exit, and unknown commands cleanly', () => {
    assert.ok(term.QUICK_COMMANDS.includes('whoami'));
    assert.ok(term.QUICK_COMMANDS.includes('sudo hire-me'));

    const who = term.executeTerminalCommand('whoami');
    assert.ok(who.lines.some((l) => l.text.includes('Dewa Putu Putra Adnyana')));

    const neo = term.executeTerminalCommand('neofetch');
    assert.equal(neo.success, true);
    assert.ok(neo.lines.some((l) => l.text.includes('Telkom University')));

    const ls = term.executeTerminalCommand('ls projects');
    assert.deepEqual(ls.action, { type: 'tab', tab: 'projects' });

    const certs = term.executeTerminalCommand('certs');
    assert.deepEqual(certs.action, { type: 'tab', tab: 'certificates' });

    const ping = term.executeTerminalCommand('ping');
    assert.ok(ping.lines.some((l) => l.text.includes('dewaputu.my.id')));

    const contact = term.executeTerminalCommand('contact');
    assert.equal(contact.action?.type, 'copy-email');

    const hire = term.executeTerminalCommand('sudo hire-me');
    assert.deepEqual(hire.action, { type: 'navigate', sectionId: 'Contact' });

    const cdAbout = term.executeTerminalCommand('cd about');
    assert.deepEqual(cdAbout.action, { type: 'navigate', sectionId: 'About' });

    assert.deepEqual(term.executeTerminalCommand('clear').action, { type: 'clear' });
    assert.deepEqual(term.executeTerminalCommand('exit').action, { type: 'close' });

    const unknown = term.executeTerminalCommand('rm -rf /');
    assert.ok(unknown.lines.some((l) => l.kind === 'error'));
  });
});

describe('m6-mobile-wow-polish: Built dist/ CSS rules & HTTP smoke', () => {
  let server: http.Server;
  let baseUrl = '';

  before(async () => {
    const indexPath = path.join(DIST_DIR, 'index.html');
    assert.ok(fs.existsSync(indexPath), 'dist/index.html must exist (run npm run build first)');

    server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url ?? '/', 'http://127.0.0.1');
      const rawPath = decodeURIComponent(reqUrl.pathname);
      const safeRel = path.normalize(rawPath).replace(/^(\.\.(\/|\\|$))+/, '').replace(/^[/\\]+/, '');
      const candidate = path.join(DIST_DIR, safeRel);

      let fileToServe = indexPath;
      if (safeRel && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        fileToServe = candidate;
      }

      const ext = path.extname(fileToServe).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream' });
      fs.createReadStream(fileToServe).pipe(res);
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

  it('built CSS contains M6 rules (scroll bar, terminal, translucent folder, tap-on, 3-col tabs, 2-col folders)', () => {
    const assetsDir = path.join(DIST_DIR, 'assets');
    const cssFiles = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.css'));
    const css = cssFiles.map((f) => fs.readFileSync(path.join(assetsDir, f), 'utf8')).join('\n');

    assert.ok(css.includes('.scroll-progress-bar'), 'Missing .scroll-progress-bar');
    assert.ok(css.includes('.mini-terminal-sheet'), 'Missing .mini-terminal-sheet');
    assert.ok(css.includes('.gf-root[data-peek'), 'Missing .gf-root[data-peek');
    assert.match(css, /\.gf-front\{[^}]*backdrop-filter:/, 'Expected translucent .gf-front backdrop-filter');
    assert.ok(
      css.includes(".about-portrait-stage[data-spider-mode='tap-on']") ||
        css.includes('[data-spider-mode=tap-on]') ||
        css.includes('[data-spider-mode="tap-on"]'),
      'Missing tap-on portrait rule'
    );
    assert.match(css, /\.portfolio-tab-bar\{[^}]*repeat\(3,/, 'Expected 3-column .portfolio-tab-bar');
    assert.match(css, /\.experience-stats\{[^}]*repeat\(2,/, 'Expected 2-column .experience-stats');
  });

  it('serves / and /project/ud-surya-grafika-company-profile with HTTP 200', async () => {
    for (const route of ['/', '/project/ud-surya-grafika-company-profile']) {
      const res = await fetch(`${baseUrl}${route}`);
      assert.equal(res.status, 200);
      assert.match(await res.text(), /<div id="root">/);
    }
  });
});

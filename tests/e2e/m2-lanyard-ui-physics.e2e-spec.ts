// E2E Gate for m2-lanyard-ui-physics
// Verifies realistic pull-and-release pendulum physics, click-to-flip rotation/twist,
// and built SPA Oswald font integration.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { build } from 'esbuild';
import * as THREE from 'three';
import { profile } from '../../src/data/profile.ts';

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, 'dist');

interface LanyardPhysicsModule {
  createLanyardPhysics: (opts: {
    anchor: THREE.Vector3;
    strapLength: number;
    clampLocalOffset?: THREE.Vector3;
    reducedMotion?: boolean;
    gravity?: number;
  }) => {
    anchor: THREE.Vector3;
    strapLength: number;
    segLen: number;
    nodes: THREE.Vector3[];
    cardPos: THREE.Vector3;
    cardVel: THREE.Vector3;
    cardQuat: THREE.Quaternion;
    currentYaw: number;
    targetFlipAngle: number;
  };
  stepLanyardPhysics: (state: ReturnType<LanyardPhysicsModule['createLanyardPhysics']>, dt: number) => void;
  startDrag: (
    state: ReturnType<LanyardPhysicsModule['createLanyardPhysics']>,
    grabLocalOffset: THREE.Vector3,
    targetWorld: THREE.Vector3
  ) => void;
  moveDrag: (
    state: ReturnType<LanyardPhysicsModule['createLanyardPhysics']>,
    targetWorld: THREE.Vector3
  ) => void;
  endDrag: (state: ReturnType<LanyardPhysicsModule['createLanyardPhysics']>) => void;
  triggerFlip: (state: ReturnType<LanyardPhysicsModule['createLanyardPhysics']>) => void;
  getStrapTwistAngle: (state: ReturnType<LanyardPhysicsModule['createLanyardPhysics']>) => number;
}

function stepFrames(
  mod: LanyardPhysicsModule,
  state: ReturnType<LanyardPhysicsModule['createLanyardPhysics']>,
  seconds: number,
  fps = 60
) {
  const frames = Math.round(seconds * fps);
  const dt = 1 / fps;
  for (let i = 0; i < frames; i++) {
    mod.stepLanyardPhysics(state, dt);
  }
}

describe('m2-lanyard-ui-physics: Coupled rigid-body pendulum physics', () => {
  let phys: LanyardPhysicsModule;

  before(async () => {
    const bundled = await build({
      entryPoints: [path.join(ROOT, 'src/components/lanyardPhysics.ts')],
      bundle: true,
      write: false,
      format: 'esm',
      platform: 'neutral',
    });

    const code = bundled.outputFiles[0].text;
    const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
    phys = (await import(dataUrl)) as LanyardPhysicsModule;
  });

  it('snaps back cleanly like a real pendulum after pulling -4.0 units left and releasing', () => {
    const state = phys.createLanyardPhysics({
      anchor: new THREE.Vector3(2.0, 2.9, 0),
      strapLength: 2.35,
      reducedMotion: true,
    });

    const restX = state.cardPos.x;
    const grabLocal = new THREE.Vector3(0, -0.3, 0);
    phys.startDrag(state, grabLocal, state.cardPos.clone());
    phys.moveDrag(state, new THREE.Vector3(restX - 4.0, state.cardPos.y + 0.6, 0));
    stepFrames(phys, state, 0.8);

    const releaseX = state.cardPos.x;
    assert.ok(releaseX < restX - 1.2, `Expected card pulled far left, got ${releaseX} vs rest ${restX}`);

    phys.endDrag(state);

    // Check fast return arc within 0.45s (not slow overdamped drift)
    stepFrames(phys, state, 0.45);
    const xAt450ms = state.cardPos.x;
    const recoveredFraction = (xAt450ms - releaseX) / (restX - releaseX);
    assert.ok(
      recoveredFraction > 0.6,
      `Expected snappy pendulum return (>60% recovered by 0.45s), got ${(recoveredFraction * 100).toFixed(1)}%`
    );

    // Check bounded finite node coordinates & segment lengths
    for (const node of state.nodes) {
      assert.ok(
        Number.isFinite(node.x) && Number.isFinite(node.y) && Number.isFinite(node.z),
        'Strap node coordinates must remain finite'
      );
    }
    for (let i = 0; i < 4; i++) {
      const segDist = state.nodes[i].distanceTo(state.nodes[i + 1]);
      assert.ok(
        segDist <= state.segLen * 1.4,
        `Strap segment ${i} stretched unexpectedly: ${segDist.toFixed(3)} vs ${state.segLen.toFixed(3)}`
      );
    }

    // Settles calmly near rest within 2.2s total after release
    stepFrames(phys, state, 1.75);
    assert.ok(
      Math.abs(state.cardPos.x - restX) < 0.75,
      `Expected card settled near rest X=${restX}, got ${state.cardPos.x}`
    );
  });

  it('click-to-flip rotates card 180 deg to back face and flips cleanly back to front', () => {
    const state = phys.createLanyardPhysics({
      anchor: new THREE.Vector3(0, 2.9, 0),
      strapLength: 2.35,
      reducedMotion: true,
    });

    phys.triggerFlip(state);
    stepFrames(phys, state, 1.2);

    const fwdBack = new THREE.Vector3(0, 0, 1).applyQuaternion(state.cardQuat);
    assert.ok(fwdBack.z < -0.75, `Expected back face facing camera (z < -0.75), got ${fwdBack.z.toFixed(3)}`);
    const twistAtBack = Math.abs(phys.getStrapTwistAngle(state));
    assert.ok(twistAtBack > 2.2, `Expected visible strap twist (~PI) on flip, got ${twistAtBack.toFixed(3)}`);

    phys.triggerFlip(state);
    stepFrames(phys, state, 1.2);

    const fwdFront = new THREE.Vector3(0, 0, 1).applyQuaternion(state.cardQuat);
    assert.ok(fwdFront.z > 0.75, `Expected front face restored (z > 0.75), got ${fwdFront.z.toFixed(3)}`);
  });

  it('flips cleanly to back and front even when triggered mid-swing after a hard pull', () => {
    const state = phys.createLanyardPhysics({
      anchor: new THREE.Vector3(0, 2.9, 0),
      strapLength: 2.35,
      reducedMotion: true,
    });

    const restX = state.cardPos.x;
    phys.startDrag(state, new THREE.Vector3(0, -0.3, 0), state.cardPos.clone());
    phys.moveDrag(state, new THREE.Vector3(restX - 4.0, state.cardPos.y + 0.6, 0));
    stepFrames(phys, state, 0.8);
    phys.endDrag(state);

    // Trigger flip while swinging rapidly
    stepFrames(phys, state, 0.15);
    assert.ok(Math.abs(state.cardVel.x) > 0.5, 'Expected card to still be swinging rapidly');
    phys.triggerFlip(state);
    stepFrames(phys, state, 1.2);

    const fwdBack = new THREE.Vector3(0, 0, 1).applyQuaternion(state.cardQuat);
    assert.ok(fwdBack.z < -0.75, `Expected back face visible after mid-swing flip (z < -0.75), got ${fwdBack.z.toFixed(3)}`);

    // Trigger flip back mid-motion
    phys.triggerFlip(state);
    stepFrames(phys, state, 1.2);

    const fwdFront = new THREE.Vector3(0, 0, 1).applyQuaternion(state.cardQuat);
    assert.ok(fwdFront.z > 0.75, `Expected front face restored after second mid-swing flip (z > 0.75), got ${fwdFront.z.toFixed(3)}`);
  });
});

interface LanyardQrModule {
  getLanyardQrTarget: () => { url: string; handle: string };
  createLanyardQrMatrix: (value: string) => {
    size: number;
    isDark: (row: number, col: number) => boolean;
  };
}

describe('m2-lanyard-ui-physics: Real scannable Instagram QR matrix', () => {
  let qrMod: LanyardQrModule;

  before(async () => {
    const bundled = await build({
      entryPoints: [path.join(ROOT, 'src/components/lanyardQr.ts')],
      bundle: true,
      write: false,
      format: 'esm',
      platform: 'browser',
      mainFields: ['browser', 'module', 'main'],
    });

    const code = bundled.outputFiles[0].text;
    const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
    qrMod = (await import(dataUrl)) as LanyardQrModule;
  });

  it('targets Dewa Instagram URL and generates a valid ISO 18004 QR matrix', () => {
    const target = qrMod.getLanyardQrTarget();
    assert.equal(target.url, 'https://www.instagram.com/putraadnyana000');
    assert.equal(target.handle, '@putraadnyana000');

    const qr = qrMod.createLanyardQrMatrix(target.url);
    assert.ok(qr.size >= 21 && (qr.size - 21) % 4 === 0, `Invalid QR matrix size: ${qr.size}`);
    assert.equal(qr.size, 29, `Expected Version 3 (29x29) for 41-byte URL at EC M, got ${qr.size}`);

    const assertFinder = (r0: number, c0: number) => {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          const onOuter = r === 0 || r === 6 || c === 0 || c === 6;
          const onInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          const expected = onOuter || onInner;
          assert.equal(
            qr.isDark(r0 + r, c0 + c),
            expected,
            `Finder mismatch at (${r0 + r}, ${c0 + c})`
          );
        }
      }
    };

    assertFinder(0, 0);
    assertFinder(0, qr.size - 7);
    assertFinder(qr.size - 7, 0);

    // 1-module light separators around all three finders
    for (let i = 0; i < 8; i++) {
      assert.equal(qr.isDark(7, i), false, `Separator mismatch at (7, ${i})`);
      assert.equal(qr.isDark(i, 7), false, `Separator mismatch at (${i}, 7)`);
      assert.equal(qr.isDark(7, qr.size - 1 - i), false, `Separator mismatch at (7, ${qr.size - 1 - i})`);
      assert.equal(qr.isDark(i, qr.size - 8), false, `Separator mismatch at (${i}, ${qr.size - 8})`);
      assert.equal(qr.isDark(qr.size - 8, i), false, `Separator mismatch at (${qr.size - 8}, ${i})`);
      assert.equal(qr.isDark(qr.size - 1 - i, 7), false, `Separator mismatch at (${qr.size - 1 - i}, 7)`);
    }

    // Alternating timing patterns along row 6 and col 6
    for (let i = 8; i < qr.size - 8; i++) {
      const expected = i % 2 === 0;
      assert.equal(qr.isDark(6, i), expected, `Horizontal timing mismatch at (6, ${i})`);
      assert.equal(qr.isDark(i, 6), expected, `Vertical timing mismatch at (${i}, 6)`);
    }

    // Fixed dark module per ISO 18004
    assert.equal(qr.isDark(qr.size - 8, 8), true, 'Fixed dark module must be dark');
  });
});

describe('m2-lanyard-ui-physics: Built dist/ includes Oswald font and serves SPA', () => {
  let server: http.Server;
  let baseUrl = '';

  before(async () => {
    const indexPath = path.join(DIST_DIR, 'index.html');
    assert.ok(fs.existsSync(indexPath), 'dist/index.html must exist (run npm run build first)');

    server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url ?? '/', 'http://127.0.0.1');
      if (reqUrl.pathname === profile.portraitMain || reqUrl.pathname === profile.lanyardOrgLogo) {
        res.writeHead(200, { 'Content-Type': 'image/png' });
        fs.createReadStream(path.join(DIST_DIR, reqUrl.pathname.replace(/^\//, ''))).pipe(res);
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      fs.createReadStream(indexPath).pipe(res);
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

  it('serves dist/index.html containing Oswald Google Font and reachable profile-nobg.png', async () => {
    const htmlRes = await fetch(`${baseUrl}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.match(html, /family=Oswald:wght@600;700/);

    const imgRes = await fetch(`${baseUrl}${profile.portraitMain}`);
    assert.equal(imgRes.status, 200);
    assert.match(imgRes.headers.get('content-type') ?? '', /^image\/png/);

    const logoRes = await fetch(`${baseUrl}${profile.lanyardOrgLogo}`);
    assert.equal(logoRes.status, 200);
    assert.match(logoRes.headers.get('content-type') ?? '', /^image\/png/);
  });
});

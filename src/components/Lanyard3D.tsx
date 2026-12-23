import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { profile } from '../data/profile';
import { useLanguage } from '../hooks/useLanguage';
import { useSoundFx } from '../hooks/useSoundFx';
import { triggerHaptic } from '../utils/haptics';
import {
  applyLanyardImpulse,
  computeScrollSwayImpulse,
  createLanyardPhysics,
  endDrag,
  getStrapTwistAngle,
  moveDrag,
  setAnchor,
  startDrag,
  stepLanyardPhysics,
  triggerFlip,
  type LanyardPhysicsState,
} from './lanyardPhysics';
import { createLanyardQrMatrix, getLanyardQrTarget } from './lanyardQr';

const CARD_W = 1.6;
const CARD_H = 2.4;
const CARD_R = 0.22;
const FACE_W = 1.49;
const FACE_H = 2.29;
const FACE_R = 0.165;
const SLOT_Y = 1.055;
const STRAP_WIDTH = 0.265;
const STRAP_SEGS = 72;
const STRAP_CROSS = 4;
const CLAMP_LOCAL_OFFSET = new THREE.Vector3(0, 1.4, 0);

function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

function pillHolePath(cx: number, cy: number, w: number, h: number): THREE.Path {
  const p = new THREE.Path();
  const r = h / 2;
  const hw = w / 2;
  p.moveTo(cx - hw + r, cy - r);
  p.absarc(cx + hw - r, cy, r, -Math.PI / 2, Math.PI / 2, false);
  p.absarc(cx - hw + r, cy, r, Math.PI / 2, (Math.PI * 3) / 2, false);
  return p;
}

function normalizeShapeUVs(geo: THREE.ShapeGeometry, w: number, h: number): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) + h / 2) / h);
  }
  uv.needsUpdate = true;
}

function createStudioEnvironment(renderer: THREE.WebGLRenderer): {
  texture: THREE.Texture;
  dispose: () => void;
} {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#090d16');

  const panelGeo = new THREE.PlaneGeometry(1, 1);
  const panels: {
    pos: [number, number, number];
    lookAt: [number, number, number];
    scale: [number, number, number];
    color: string;
    intensity: number;
  }[] = [
    { pos: [-5, 6, 8], lookAt: [0, 0, 0], scale: [9, 5, 1], color: '#ffffff', intensity: 3.2 },
    { pos: [6, 3, 7], lookAt: [0, 0, 0], scale: [6, 4, 1], color: '#dbeafe', intensity: 1.9 },
    { pos: [0, 9, 2], lookAt: [0, 0, 0], scale: [10, 4, 1], color: '#f8fafc', intensity: 2.3 },
    { pos: [-8, -1, 3], lookAt: [0, 0, 0], scale: [5, 7, 1], color: '#bfdbfe', intensity: 1.3 },
    { pos: [8, -2, 2], lookAt: [0, 0, 0], scale: [5, 7, 1], color: '#e2e8f0', intensity: 1.0 },
    { pos: [0, -7, 5], lookAt: [0, 0, 0], scale: [9, 3, 1], color: '#94a3b8', intensity: 0.7 },
    { pos: [-4, 4, -8], lookAt: [0, 0, 0], scale: [8, 6, 1], color: '#f1f5f9', intensity: 2.1 },
    { pos: [5, -3, -7], lookAt: [0, 0, 0], scale: [7, 5, 1], color: '#cbd5e1', intensity: 1.2 },
  ];

  const mats: THREE.MeshBasicMaterial[] = [];
  for (const p of panels) {
    const col = new THREE.Color(p.color).multiplyScalar(p.intensity);
    const mat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide });
    mats.push(mat);
    const m = new THREE.Mesh(panelGeo, mat);
    m.position.set(...p.pos);
    m.scale.set(...p.scale);
    m.lookAt(...p.lookAt);
    envScene.add(m);
  }

  const rt = pmrem.fromScene(envScene, 0.04);
  panelGeo.dispose();
  mats.forEach((m) => m.dispose());
  pmrem.dispose();

  return {
    texture: rt.texture,
    dispose: () => rt.dispose(),
  };
}

function createGrainNormalMap(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(size, size);
    const d = img.data;
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < d.length; i += 4) {
      d[i] = 120 + Math.floor(rand() * 16);
      d[i + 1] = 120 + Math.floor(rand() * 16);
      d[i + 2] = 246 + Math.floor(rand() * 9);
      d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 4);
  return tex;
}

function createFabricNormalMap(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(size, size);
    const d = img.data;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const twill = Math.sin((x + y) * 0.785) * 0.5 + Math.cos((x - y) * 1.57) * 0.25;
        const rib = Math.sin(x * 1.57) * 0.35;
        d[idx] = Math.round(128 + (twill + rib) * 32);
        d[idx + 1] = Math.round(128 + Math.cos(y * 1.57) * 24);
        d[idx + 2] = 232;
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 2);
  return tex;
}

function drawCreamBase(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#eee9dc');
  bg.addColorStop(0.55, '#e8e2d2');
  bg.addColorStop(1, '#dfd8c6');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle blueprint drafting grid
  ctx.strokeStyle = 'rgba(20, 33, 61, 0.075)';
  ctx.lineWidth = 1.4;
  for (let x = 48; x < w; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 48; y < h; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Fine distressed paper speckles
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 650; i++) {
    const px = rand() * w;
    const py = rand() * h;
    const sz = 1 + rand() * 2.5;
    ctx.fillStyle =
      rand() > 0.5 ? `rgba(17, 27, 51, ${0.02 + rand() * 0.035})` : `rgba(255, 252, 240, ${0.15 + rand() * 0.12})`;
    ctx.fillRect(px, py, sz, sz);
  }
}

function drawUniversityCrest(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  logoImg: HTMLImageElement | null
): void {
  if (logoImg && logoImg.naturalWidth > 0 && logoImg.naturalHeight > 0) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const destH = 92;
    // Crop only the red book + grey U emblem above the "Universitas Telkom" wordmark (y>=161).
    if (logoImg.naturalWidth === 225 && logoImg.naturalHeight === 256) {
      const sx = 72;
      const sy = 29;
      const sw = 83;
      const sh = 120;
      const destW = Math.round((sw / sh) * destH);
      ctx.drawImage(logoImg, sx, sy, sw, sh, x - destW / 2, y - destH / 2, destW, destH);
    } else {
      const scale = Math.min(68 / logoImg.naturalWidth, destH / logoImg.naturalHeight);
      const destW = logoImg.naturalWidth * scale;
      const drawH = logoImg.naturalHeight * scale;
      ctx.drawImage(logoImg, x - destW / 2, y - drawH / 2, destW, drawH);
    }
    ctx.restore();
  }

  // 3-line stacked uppercase text beside emblem
  const textX = x + 46;
  ctx.save();
  ctx.fillStyle = '#14213d';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = '700 31px "Oswald", Impact, sans-serif';
  ctx.fillText('TELKOM', textX, y - 42);
  ctx.fillText('UNIVERSITY', textX, y - 11);
  ctx.font = '600 24px "Oswald", Impact, sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText('BANDUNG', textX, y + 20);
  ctx.restore();
}

function drawOceanWavePanel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, '#0f2544');
  grad.addColorStop(0.45, '#193b63');
  grad.addColorStop(1, '#091528');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  // Layered moody wave / signal contour ribbons
  for (let i = 0; i < 18; i++) {
    const baseY = y + (i / 17) * h;
    ctx.beginPath();
    ctx.moveTo(x - 10, baseY);
    for (let px = 0; px <= w + 20; px += 22) {
      const wave =
        Math.sin(px * 0.018 + i * 0.75) * (16 + (i % 4) * 5) +
        Math.cos(px * 0.042 - i * 0.4) * 8;
      ctx.lineTo(x + px, baseY + wave);
    }
    ctx.lineTo(x + w + 20, y + h + 20);
    ctx.lineTo(x - 10, y + h + 20);
    ctx.closePath();
    const alpha = 0.1 + (i % 3) * 0.06;
    ctx.fillStyle = i % 2 === 0 ? `rgba(56, 118, 178, ${alpha})` : `rgba(8, 19, 36, ${alpha + 0.18})`;
    ctx.fill();

    ctx.strokeStyle = i % 3 === 0 ? 'rgba(219, 234, 254, 0.24)' : 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = i % 3 === 0 ? 2.2 : 1.2;
    ctx.beginPath();
    for (let px = 0; px <= w + 20; px += 20) {
      const wave =
        Math.sin(px * 0.018 + i * 0.75) * (16 + (i % 4) * 5) +
        Math.cos(px * 0.042 - i * 0.4) * 8;
      if (px === 0) ctx.moveTo(x + px, baseY + wave);
      else ctx.lineTo(x + px, baseY + wave);
    }
    ctx.stroke();
  }

  // Subtle top-left sheen highlight
  const sheen = ctx.createRadialGradient(x + w * 0.25, y + h * 0.2, 20, x + w * 0.3, y + h * 0.25, w * 0.8);
  sheen.addColorStop(0, 'rgba(186, 230, 253, 0.18)');
  sheen.addColorStop(1, 'rgba(15, 37, 68, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x, y, w, h);

  ctx.restore();

  // Crisp drafting border
  ctx.strokeStyle = '#14213d';
  ctx.lineWidth = 4;
  ctx.strokeRect(x, y, w, h);
}

function drawFooterChromeRing(ctx: CanvasRenderingContext2D): void {
  // Stylized glossy silver curved ring sweeping out from bottom-left corner
  ctx.save();
  ctx.beginPath();
  ctx.arc(48, 1468, 162, -Math.PI * 0.62, Math.PI * 0.12);
  ctx.lineWidth = 34;
  const metal = ctx.createLinearGradient(0, 1290, 210, 1520);
  metal.addColorStop(0, '#94a3b8');
  metal.addColorStop(0.28, '#f8fafc');
  metal.addColorStop(0.55, '#475569');
  metal.addColorStop(0.78, '#e2e8f0');
  metal.addColorStop(1, '#1e293b');
  ctx.strokeStyle = metal;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Crisp inner specular rim
  ctx.beginPath();
  ctx.arc(48, 1468, 162, -Math.PI * 0.58, Math.PI * 0.06);
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.stroke();
  ctx.restore();
}

function paintFrontCard(
  canvas: HTMLCanvasElement,
  portraitImg: HTMLImageElement | null,
  logoImg: HTMLImageElement | null
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;

  drawCreamBase(ctx, W, H);

  // Drafting guide lines + terminal dots framing poster
  ctx.strokeStyle = 'rgba(20, 33, 61, 0.42)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(68, 224);
  ctx.lineTo(W - 68, 224);
  ctx.moveTo(68, 434);
  ctx.lineTo(W - 68, 434);
  ctx.stroke();

  ctx.fillStyle = '#14213d';
  for (const [dx, dy] of [
    [68, 224],
    [W - 68, 224],
    [68, 434],
    [W - 68, 434],
    [68, 1140],
    [W - 68, 1140],
  ]) {
    ctx.beginPath();
    ctx.arc(dx, dy, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Top-left dark navy "JUNIOR" tag
  ctx.save();
  ctx.fillStyle = '#14213d';
  ctx.fillRect(68, 128, 222, 68);
  ctx.fillStyle = '#f2ede1';
  ctx.font = '700 42px "Oswald", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('JUNIOR', 179, 165);
  ctx.restore();

  // Top-right Telkom University Bandung crest
  drawUniversityCrest(ctx, 686, 162, logoImg);

  // Giant ultra-bold condensed dark navy headline behind portrait head
  ctx.save();
  ctx.fillStyle = '#111b33';
  ctx.font = '700 228px "Oswald", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('ENGINEER', W / 2, 422, W - 110);

  // Subtle diagonal graphic slash accent clear of portrait center
  ctx.translate(326, 332);
  ctx.rotate(-0.45);
  ctx.fillStyle = '#e8e2d2';
  ctx.fillRect(-12, -98, 12, 200);
  ctx.fillRect(8, -98, 7, 200);
  ctx.restore();

  // Ocean/data-wave square backdrop behind portrait
  drawOceanWavePanel(ctx, 102, 456, 616, 620);

  // Vertical bold condensed navy strip on right margin
  ctx.save();
  ctx.translate(866, 816);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#111b33';
  ctx.font = '700 72px "Oswald", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TEKNIK TELEKOMUNIKASI', 0, 0, 740);
  ctx.restore();

  // Small vertical coordinate detail on far right margin
  ctx.save();
  ctx.fillStyle = '#475569';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('01 • PTR', 868, 1138);
  ctx.restore();

  // Subtle decorative left-side vertical frame marks
  ctx.fillStyle = '#14213d';
  ctx.fillRect(66, 512, 14, 14);
  ctx.fillRect(66, 982, 14, 14);

  // Layered foreground portrait cutout (overlapping bottom of ENGINEER & wave square)
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 170, W, 1018);
  ctx.clip();

  if (portraitImg && portraitImg.naturalWidth > 0 && portraitImg.naturalHeight > 0) {
    const iw = portraitImg.naturalWidth;
    const ih = portraitImg.naturalHeight;
    // Slight warm poster contrast + natural grounding shadow behind silhouette
    const drawH = 965;
    const drawW = (iw / ih) * drawH;
    const drawX = (W - drawW) * 0.44;
    const drawY = 1190 - drawH + 34;

    ctx.shadowColor = 'rgba(7, 13, 28, 0.55)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetX = -8;
    ctx.shadowOffsetY = 10;
    ctx.filter = 'contrast(1.06) saturate(0.95)';
    ctx.drawImage(portraitImg, drawX, drawY, drawW, drawH);
    ctx.filter = 'none';
    ctx.shadowColor = 'transparent';
  }
  ctx.restore();

  // Tilted cream ribbon name bar across lower chest
  ctx.save();
  ctx.translate(454, 1086);
  ctx.rotate(-0.026);
  ctx.fillStyle = 'rgba(10, 17, 36, 0.35)';
  ctx.fillRect(-368, -42, 748, 86);
  ctx.fillStyle = '#f5f0e3';
  ctx.fillRect(-374, -48, 748, 86);
  ctx.strokeStyle = '#14213d';
  ctx.lineWidth = 4;
  ctx.strokeRect(-374, -48, 748, 86);
  ctx.fillStyle = '#111b33';
  ctx.font = '700 50px "Oswald", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DEWA PUTU PUTRA ADNYANA', 0, -2, 704);
  ctx.restore();

  // Bottom deep navy footer band
  ctx.fillStyle = '#111b33';
  ctx.fillRect(0, 1188, W, H - 1188);

  // Subtle cream top edge pinstripe on footer
  ctx.fillStyle = 'rgba(245, 240, 227, 0.28)';
  ctx.fillRect(0, 1188, W, 3);

  // Curved silver chrome 3D ring sweeping across bottom-left corner
  drawFooterChromeRing(ctx);

  // Giant cream PORTFOLIO headline
  ctx.save();
  ctx.fillStyle = '#f2ede1';
  ctx.font = '700 132px "Oswald", Impact, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('PORTFOLIO', 204, 1368, 520);
  ctx.restore();

  // Bottom-right stacked motto + double-ring emblem
  ctx.save();
  ctx.strokeStyle = 'rgba(242, 237, 225, 0.72)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(766, 1344, 24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(766, 1344, 13, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#e8e2d2';
  ctx.font = '600 28px "Inter", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText("Don't", 812, 1298);
  ctx.fillText('repeat', 812, 1330);
  ctx.fillText('yourself', 812, 1362);
  ctx.restore();

  // Inner subtle poster border
  ctx.strokeStyle = 'rgba(17, 27, 51, 0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, W - 44, H - 44);
}

function drawQrMatrix(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  value: string
): void {
  const qr = createLanyardQrMatrix(value);
  const quiet = 4;
  const total = qr.size + quiet * 2;
  const cell = Math.floor(size / total);
  const gridPx = qr.size * cell;
  const startX = Math.round(x + (size - gridPx) / 2);
  const startY = Math.round(y + (size - gridPx) / 2);

  ctx.fillStyle = '#f8f4ea';
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, 12);
  ctx.fill();

  ctx.fillStyle = '#111b33';
  for (let r = 0; r < qr.size; r++) {
    for (let c = 0; c < qr.size; c++) {
      if (qr.isDark(r, c)) {
        ctx.fillRect(startX + c * cell, startY + r * cell, cell, cell);
      }
    }
  }
}

function paintBackCard(canvas: HTMLCanvasElement, logoImg: HTMLImageElement | null): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;

  drawCreamBase(ctx, W, H);

  // Top-left diagonal-striped "SCAN HERE" badge
  ctx.save();
  ctx.fillStyle = '#14213d';
  ctx.fillRect(68, 128, 250, 68);
  ctx.beginPath();
  ctx.rect(68, 128, 42, 68);
  ctx.clip();
  ctx.strokeStyle = '#e8e2d2';
  ctx.lineWidth = 8;
  for (let i = -40; i < 120; i += 20) {
    ctx.beginPath();
    ctx.moveTo(68 + i, 128);
    ctx.lineTo(68 + i - 36, 196);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#f2ede1';
  ctx.font = '700 34px "Oswald", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SCAN HERE', 214, 165);
  ctx.restore();

  // Top-right crest
  drawUniversityCrest(ctx, 686, 162, logoImg);

  // Center framing rules
  ctx.strokeStyle = 'rgba(20, 33, 61, 0.42)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(68, 224);
  ctx.lineTo(W - 68, 224);
  ctx.moveTo(68, 1140);
  ctx.lineTo(W - 68, 1140);
  ctx.stroke();

  // Header
  ctx.fillStyle = '#111b33';
  ctx.font = '700 72px "Oswald", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CONNECT OUR', 428, 356);
  ctx.fillStyle = '#334155';
  ctx.font = '600 38px "Oswald", Impact, sans-serif';
  ctx.fillText('— SOSMED —', 428, 418);

  // Framed QR panel
  const qrTarget = getLanyardQrTarget();
  ctx.fillStyle = '#111b33';
  ctx.beginPath();
  ctx.roundRect(156, 466, 544, 544, 24);
  ctx.fill();
  drawQrMatrix(ctx, 184, 494, 488, qrTarget.url);

  ctx.fillStyle = '#14213d';
  ctx.font = '600 28px "JetBrains Mono", monospace';
  ctx.fillText(qrTarget.handle, 428, 1072);

  // Vertical right strip
  ctx.save();
  ctx.translate(866, 738);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#111b33';
  ctx.font = '700 70px "Oswald", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TEKNIK TELEKOMUNIKASI', 0, 0, 760);
  ctx.restore();

  // Bottom dark navy footer
  ctx.fillStyle = '#111b33';
  ctx.fillRect(0, 1188, W, H - 1188);
  drawFooterChromeRing(ctx);

  ctx.fillStyle = '#f2ede1';
  ctx.font = '700 54px "Oswald", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(profile.fullName.toUpperCase(), 546, 1326, 720);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 30px "Oswald", Impact, sans-serif';
  ctx.fillText('— Network & Linux Engineer —', 546, 1384);

  ctx.strokeStyle = 'rgba(17, 27, 51, 0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, W - 44, H - 44);
}

function paintStrapCanvas(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;

  ctx.fillStyle = '#08090c';
  ctx.fillRect(0, 0, W, H);

  // Subtle woven twill diagonal bands
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.055)';
  ctx.lineWidth = 4;
  for (let x = -H; x < W + H; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + H, H);
    ctx.stroke();
  }

  // Subtle stitched fabric edges
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.moveTo(0, 16);
  ctx.lineTo(W, 16);
  ctx.moveTo(0, H - 16);
  ctx.lineTo(W, H - 16);
  ctx.stroke();
  ctx.setLineDash([]);

  // Repeating white circular monogram + "Dewa Putra" branding
  for (const offsetX of [0, W / 2]) {
    ctx.save();
    ctx.translate(offsetX + 94, H / 2);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 54px "Oswald", Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('D', 0, 4);
    ctx.restore();

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 64px "Oswald", Impact, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Dewa Putra', offsetX + 160, H / 2 + 4);
  }
}

function createRibbonBufferGeometry(segs: number, cross: number): THREE.BufferGeometry {
  const vertCount = (segs + 1) * (cross + 1);
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < cross; j++) {
      const a = i * (cross + 1) + j;
      const b = a + cross + 1;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Interactive Three.js 3D Lanyard matching the editorial reference design
 * with coupled rigid-body + 5-node strap pendulum physics, full-hero drag,
 * and click-to-flip 180° back view.
 */
interface Lanyard3DProps {
  heroReady?: boolean;
}

export function Lanyard3D({ heroReady = true }: Lanyard3DProps) {
  const { copy } = useLanguage();
  const { playFlip } = useSoundFx();
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const physicsRef = useRef<LanyardPhysicsState | null>(null);
  const playFlipRef = useRef(playFlip);
  const entrancePlayedRef = useRef(false);
  const [dragging, setDragging] = useState(false);
  const [interacted, setInteracted] = useState(false);

  useEffect(() => {
    playFlipRef.current = playFlip;
  }, [playFlip]);

  useEffect(() => {
    if (!heroReady || entrancePlayedRef.current || !physicsRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      entrancePlayedRef.current = true;
      return;
    }
    entrancePlayedRef.current = true;
    applyLanyardImpulse(physicsRef.current, 3.2, -0.8, 1.8);
  }, [heroReady]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = 1.05;

    const scene = new THREE.Scene();
    const env = createStudioEnvironment(renderer);
    scene.environment = env.texture;

    const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
    camera.position.set(0, 0, 9.6);

    const keyLight = new THREE.DirectionalLight('#ffffff', 1.65);
    keyLight.position.set(-2.5, 4, 6);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#cbd5e1', 0.4);
    fillLight.position.set(3, -1, 4);
    scene.add(fillLight);

    const ambient = new THREE.AmbientLight('#e2e8f0', 0.45);
    scene.add(ambient);

    // Procedural canvases & textures
    const frontCanvas = document.createElement('canvas');
    frontCanvas.width = 1024;
    frontCanvas.height = 1536;
    const backCanvas = document.createElement('canvas');
    backCanvas.width = 1024;
    backCanvas.height = 1536;
    const strapCanvas = document.createElement('canvas');
    strapCanvas.width = 1024;
    strapCanvas.height = 256;

    let loadedPortrait: HTMLImageElement | null = null;
    let loadedLogo: HTMLImageElement | null = null;
    paintFrontCard(frontCanvas, null, null);
    paintBackCard(backCanvas, null);
    paintStrapCanvas(strapCanvas);

    const frontTex = new THREE.CanvasTexture(frontCanvas);
    frontTex.colorSpace = THREE.SRGBColorSpace;
    frontTex.anisotropy = 8;

    const backTex = new THREE.CanvasTexture(backCanvas);
    backTex.colorSpace = THREE.SRGBColorSpace;
    backTex.anisotropy = 8;

    const strapTex = new THREE.CanvasTexture(strapCanvas);
    strapTex.colorSpace = THREE.SRGBColorSpace;
    strapTex.wrapS = THREE.RepeatWrapping;
    strapTex.wrapT = THREE.ClampToEdgeWrapping;
    strapTex.anisotropy = 8;

    const grainNormal = createGrainNormalMap();
    const fabricNormal = createFabricNormalMap();

    let disposed = false;
    const portraitImg = new Image();
    portraitImg.onload = () => {
      if (disposed) return;
      loadedPortrait = portraitImg;
      paintFrontCard(frontCanvas, loadedPortrait, loadedLogo);
      frontTex.needsUpdate = true;
    };
    portraitImg.src = profile.portraitMain;

    const logoImg = new Image();
    logoImg.onload = () => {
      if (disposed) return;
      loadedLogo = logoImg;
      paintFrontCard(frontCanvas, loadedPortrait, loadedLogo);
      paintBackCard(backCanvas, loadedLogo);
      frontTex.needsUpdate = true;
      backTex.needsUpdate = true;
    };
    logoImg.src = profile.lanyardOrgLogo;

    void document.fonts.ready.then(() => {
      if (disposed) return;
      paintFrontCard(frontCanvas, loadedPortrait, loadedLogo);
      paintBackCard(backCanvas, loadedLogo);
      paintStrapCanvas(strapCanvas);
      frontTex.needsUpdate = true;
      backTex.needsUpdate = true;
      strapTex.needsUpdate = true;
    });

    // Materials
    const holderMat = new THREE.MeshPhysicalMaterial({
      color: '#262429',
      roughness: 0.35,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const frontMat = new THREE.MeshPhysicalMaterial({
      map: frontTex,
      normalMap: grainNormal,
      normalScale: new THREE.Vector2(0.05, 0.05),
      roughness: 0.4,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });
    const backMat = new THREE.MeshPhysicalMaterial({
      map: backTex,
      normalMap: grainNormal,
      normalScale: new THREE.Vector2(0.05, 0.05),
      roughness: 0.4,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });
    const metalMat = new THREE.MeshStandardMaterial({
      color: '#d9dce2',
      metalness: 0.96,
      roughness: 0.17,
    });
    const strapMat = new THREE.MeshPhysicalMaterial({
      map: strapTex,
      normalMap: fabricNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.86,
      metalness: 0.02,
      sheen: 0.25,
      sheenColor: new THREE.Color('#1e293b'),
      sheenRoughness: 0.72,
      envMapIntensity: 0.35,
      side: THREE.DoubleSide,
    });

    // Card assembly (holder + inset front/back + silver hardware)
    const cardGroup = new THREE.Group();

    const holderShape = roundedRectShape(CARD_W, CARD_H, CARD_R);
    holderShape.holes.push(pillHolePath(0, SLOT_Y, 0.36, 0.075));
    const holderGeo = new THREE.ExtrudeGeometry(holderShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 4,
      curveSegments: 24,
    });
    holderGeo.translate(0, 0, -0.011);
    const holderMesh = new THREE.Mesh(holderGeo, holderMat);
    cardGroup.add(holderMesh);

    const faceShape = roundedRectShape(FACE_W, FACE_H, FACE_R);
    faceShape.holes.push(pillHolePath(0, SLOT_Y, 0.375, 0.09));
    const faceGeo = new THREE.ShapeGeometry(faceShape, 24);
    normalizeShapeUVs(faceGeo, FACE_W, FACE_H);

    const frontMesh = new THREE.Mesh(faceGeo, frontMat);
    frontMesh.position.z = 0.0205;
    cardGroup.add(frontMesh);

    const backMesh = new THREE.Mesh(faceGeo, backMat);
    backMesh.position.z = -0.0205;
    backMesh.rotation.y = Math.PI;
    cardGroup.add(backMesh);

    // Metallic split key-ring
    const ringGeo = new THREE.TorusGeometry(0.092, 0.015, 16, 36);
    const ringMesh = new THREE.Mesh(ringGeo, metalMat);
    ringMesh.position.set(0, 1.135, 0);
    ringMesh.rotation.y = 0.28;
    cardGroup.add(ringMesh);

    // Swivel loop
    const swivelGeo = new THREE.TorusGeometry(0.042, 0.013, 12, 24);
    const swivelMesh = new THREE.Mesh(swivelGeo, metalMat);
    swivelMesh.position.set(0, 1.245, 0);
    swivelMesh.rotation.y = Math.PI / 2;
    cardGroup.add(swivelMesh);

    // Brushed silver rectangular strap clamp
    const clampShape = roundedRectShape(0.3, 0.145, 0.032);
    const clampGeo = new THREE.ExtrudeGeometry(clampShape, {
      depth: 0.052,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 3,
      curveSegments: 12,
    });
    clampGeo.translate(0, 0, -0.026);
    const clampMesh = new THREE.Mesh(clampGeo, metalMat);
    clampMesh.position.set(0, 1.335, 0);
    cardGroup.add(clampMesh);

    scene.add(cardGroup);

    // Dynamic woven strap ribbon (in-place BufferGeometry updates — zero per-frame allocations)
    const strapGeo = createRibbonBufferGeometry(STRAP_SEGS, STRAP_CROSS);
    const strapMesh = new THREE.Mesh(strapGeo, strapMat);
    strapMesh.frustumCulled = false;
    scene.add(strapMesh);

    // Physics setup
    const physics = createLanyardPhysics({
      anchor: new THREE.Vector3(2.0, 2.9, 0),
      strapLength: 2.35,
      clampLocalOffset: CLAMP_LOCAL_OFFSET,
      reducedMotion: prefersReduced,
    });
    physicsRef.current = physics;
    if (heroReady && !entrancePlayedRef.current && !prefersReduced) {
      entrancePlayedRef.current = true;
      applyLanyardImpulse(physics, 3.2, -0.8, 1.8);
    }

    let isMobileMode = window.innerWidth <= 900;

    const handleResize = () => {
      const rect = wrap.getBoundingClientRect();
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;

      isMobileMode = window.innerWidth <= 900;
      const fovRad = THREE.MathUtils.degToRad(camera.fov);
      const tanHalf = Math.tan(fovRad / 2);

      let anchorX = 0;
      let anchorY = 0;
      let strapLen = 1.65;

      if (isMobileMode) {
        const fitW = 2.9 / (2 * tanHalf * camera.aspect);
        const fitH = 4.1 / (2 * tanHalf);
        camera.position.z = Math.max(7.6, fitW, fitH);
        const visH = 2 * camera.position.z * tanHalf;
        anchorX = 0;
        anchorY = visH * 0.5 + 0.5;
        strapLen = Math.max(1.35, visH * 0.34);
        setAnchor(physics, new THREE.Vector3(anchorX, anchorY, 0), strapLen);
      } else {
        camera.position.z = THREE.MathUtils.clamp(9.7 / Math.min(camera.aspect / 1.45, 1.15), 8.5, 11.4);
        const visH = 2 * camera.position.z * tanHalf;
        const visW = visH * camera.aspect;
        const heroHalfW = Math.min(w, 1420) * 0.5;
        anchorX = ((heroHalfW * 0.55) / w) * visW;
        anchorY = visH * 0.5 + 0.45;
        // Center the full card (holder + hardware) inside the desktop hero with breathing margin.
        strapLen = Math.max(1.65, visH * 0.5 - 0.78);
        setAnchor(physics, new THREE.Vector3(anchorX, anchorY, 0), strapLen);
      }
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();

      const cardBottomWorld = new THREE.Vector3(
        anchorX,
        anchorY - strapLen - CLAMP_LOCAL_OFFSET.y - CARD_H * 0.5,
        0
      );
      const proj = cardBottomWorld.project(camera);
      const hintX = ((proj.x + 1) * 0.5) * w;
      const cardBottomY = ((1 - proj.y) * 0.5) * h;
      const hintY = Math.min(h - 24, Math.max(24, cardBottomY + (isMobileMode ? 12 : 18)));
      wrap.style.setProperty('--hint-x', `${hintX.toFixed(1)}px`);
      wrap.style.setProperty('--hint-y', `${hintY.toFixed(1)}px`);
    };
    handleResize();
    const ro = new ResizeObserver(handleResize);
    ro.observe(wrap);

    // Scratch math for ribbon update & raycasting
    const curve = new THREE.CatmullRomCurve3(physics.nodes, false, 'centripetal', 0.5);
    const pt = new THREE.Vector3();
    const tan = new THREE.Vector3();
    const side = new THREE.Vector3();
    const norm = new THREE.Vector3();
    const forwardRef = new THREE.Vector3(0, 0, 1);
    const altRef = new THREE.Vector3(1, 0, 0);
    const tempV = new THREE.Vector3();

    const updateStrapRibbon = () => {
      curve.points = physics.nodes;
      const totalLen = Math.max(curve.getLength(), 0.5);
      const twistEnd = getStrapTwistAngle(physics);
      const posAttr = strapGeo.attributes.position as THREE.BufferAttribute;
      const normAttr = strapGeo.attributes.normal as THREE.BufferAttribute;
      const uvAttr = strapGeo.attributes.uv as THREE.BufferAttribute;

      const hw = STRAP_WIDTH * 0.5;
      const uvRepeatU = totalLen / 1.4;

      let vIdx = 0;
      for (let i = 0; i <= STRAP_SEGS; i++) {
        const t = i / STRAP_SEGS;
        curve.getPoint(t, pt);
        curve.getTangent(t, tan).normalize();

        // Smooth ribbon width frame pointing right-to-left correctly so text reads unmirrored
        const ref = Math.abs(tan.dot(forwardRef)) < 0.9 ? forwardRef : altRef;
        side.crossVectors(tan, ref).normalize();
        norm.crossVectors(side, tan).normalize();

        const twist = twistEnd * t * t * (3 - 2 * t);
        const ct = Math.cos(twist);
        const st = Math.sin(twist);

        const rx = side.x * ct + norm.x * st;
        const ry = side.y * ct + norm.y * st;
        const rz = side.z * ct + norm.z * st;

        const nx = norm.x * ct - side.x * st;
        const ny = norm.y * ct - side.y * st;
        const nz = norm.z * ct - side.z * st;

        for (let j = 0; j <= STRAP_CROSS; j++) {
          const s = j / STRAP_CROSS;
          const off = (s - 0.5) * 2 * hw;
          // Subtle fabric camber across ribbon width for realistic softbox shading
          const bulge = Math.sin(s * Math.PI) * 0.008;
          posAttr.setXYZ(
            vIdx,
            pt.x + rx * off + nx * bulge,
            pt.y + ry * off + ny * bulge,
            pt.z + rz * off + nz * bulge
          );
          normAttr.setXYZ(vIdx, nx, ny, nz);
          uvAttr.setXY(vIdx, t * uvRepeatU, 1 - s);
          vIdx++;
        }
      }

      posAttr.needsUpdate = true;
      normAttr.needsUpdate = true;
      uvAttr.needsUpdate = true;
    };

    // Raycast-driven interaction (keeps hero CTAs & links 100% clickable on desktop)
    const hitMeshes = [holderMesh, frontMesh, backMesh, clampMesh];
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const hitWorld = new THREE.Vector3();

    let isDraggingLocal = false;
    let activePointerId: number | null = null;
    let downX = 0;
    let downY = 0;
    let maxMoveDist = 0;
    let downTime = 0;

    const isBlockedByUi = (target: EventTarget | null) =>
      target instanceof Element &&
      Boolean(target.closest('.navbar-root, [role="dialog"], button, a, input, textarea, select'));

    const hitTest = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        return null;
      }
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      return hits.length > 0 ? hits[0] : null;
    };

    const hitTestForPointer = (clientX: number, clientY: number, isTouch: boolean) => {
      const direct = hitTest(clientX, clientY);
      if (direct || !isTouch) return direct;
      for (const [dx, dy] of [
        [14, 0],
        [-14, 0],
        [0, 14],
        [0, -14],
      ]) {
        const hit = hitTest(clientX + dx, clientY + dy);
        if (hit) return hit;
      }
      return null;
    };

    const projectToDragPlane = (clientX: number, clientY: number, out: THREE.Vector3) => {
      const rect = canvas.getBoundingClientRect();
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      raycaster.ray.intersectPlane(dragPlane, out);
      return out;
    };

    const onWindowPointerMove = (e: PointerEvent) => {
      if (isDraggingLocal) {
        if (activePointerId !== null && e.pointerId !== activePointerId) return;
        maxMoveDist = Math.max(maxMoveDist, Math.hypot(e.clientX - downX, e.clientY - downY));
        projectToDragPlane(e.clientX, e.clientY, hitWorld);
        moveDrag(physics, hitWorld);
        return;
      }
      if (e.pointerType !== 'mouse') return;
      const hit = hitTest(e.clientX, e.clientY);
      const interactive = hit !== null;
      canvas.style.pointerEvents = interactive ? 'auto' : 'none';
      canvas.style.cursor = interactive ? 'grab' : '';
      canvas.style.touchAction = interactive ? 'none' : 'pan-y';
    };

    const onPointerDown = (e: PointerEvent) => {
      if (isDraggingLocal) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (isBlockedByUi(e.target)) return;
      const hit = hitTestForPointer(e.clientX, e.clientY, e.pointerType === 'touch');
      if (!hit) return;
      if (e.cancelable) e.preventDefault();
      isDraggingLocal = true;
      activePointerId = e.pointerId;
      downX = e.clientX;
      downY = e.clientY;
      maxMoveDist = 0;
      downTime = performance.now();
      setDragging(true);
      setInteracted(true);
      triggerHaptic(8);

      canvas.style.pointerEvents = 'auto';
      canvas.style.cursor = 'grabbing';
      canvas.style.touchAction = 'none';
      document.body.style.userSelect = 'none';

      dragPlane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, 1), hit.point);
      const localGrab = cardGroup.worldToLocal(tempV.copy(hit.point));
      startDrag(physics, localGrab, hit.point);
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Window-targeted touch events on WebKit may reject pointer capture on canvas.
      }
    };

    const releaseDrag = (e: PointerEvent, allowFlip: boolean) => {
      if (!isDraggingLocal) return;
      if (activePointerId !== null && e.pointerId !== activePointerId) return;

      const gestureDist = Math.max(maxMoveDist, Math.hypot(e.clientX - downX, e.clientY - downY));
      const elapsedMs = performance.now() - downTime;

      isDraggingLocal = false;
      activePointerId = null;
      endDrag(physics);
      setDragging(false);
      document.body.style.userSelect = '';

      try {
        if (canvas.hasPointerCapture(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore if capture was never acquired or already released.
      }

      const maxTapDist = e.pointerType === 'touch' ? 18 : 6;
      if (allowFlip && gestureDist < maxTapDist && elapsedMs < 400) {
        triggerFlip(physics);
        setInteracted(true);
        playFlipRef.current();
        triggerHaptic(10);
      }

      const stillHit = e.pointerType === 'mouse' && hitTest(e.clientX, e.clientY) !== null;
      canvas.style.pointerEvents = stillHit ? 'auto' : 'none';
      canvas.style.cursor = stillHit ? 'grab' : '';
      canvas.style.touchAction = stillHit ? 'none' : 'pan-y';
    };

    const onPointerUp = (e: PointerEvent) => releaseDrag(e, true);
    const onPointerCancel = (e: PointerEvent) => releaseDrag(e, false);

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      if (isDraggingLocal) {
        if (e.cancelable) e.preventDefault();
        return;
      }
      if (isBlockedByUi(e.target)) return;
      const touch = e.touches[0];
      if (hitTestForPointer(touch.clientX, touch.clientY, true) !== null && e.cancelable) {
        e.preventDefault();
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (isDraggingLocal && e.cancelable) {
        e.preventDefault();
      }
    };

    const onWindowPointerLeave = () => {
      if (isDraggingLocal) return;
      canvas.style.pointerEvents = 'none';
      canvas.style.cursor = '';
      canvas.style.touchAction = 'pan-y';
    };

    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onWindowPointerMove, { passive: true, capture: true });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    window.addEventListener('touchstart', onTouchStart, { passive: false });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    document.addEventListener('pointerleave', onWindowPointerLeave);

    let rafId = 0;
    let lastTime = performance.now();
    let isInView = true;
    let isTabVisible = !document.hidden;
    let lastScrollY = window.scrollY;
    let lastScrollTs = performance.now();

    const animate = (now: number) => {
      if (disposed || !isInView || !isTabVisible) {
        rafId = 0;
        return;
      }
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      stepLanyardPhysics(physics, dt);

      cardGroup.position.copy(physics.cardPos);
      cardGroup.quaternion.copy(physics.cardQuat);
      updateStrapRibbon();

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
    };

    const syncLoop = () => {
      const shouldRun = !disposed && isInView && isTabVisible;
      if (shouldRun && !rafId) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(animate);
      } else if (!shouldRun && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            ([entry]) => {
              isInView = Boolean(entry?.isIntersecting);
              if (isInView) {
                lastScrollY = window.scrollY;
                lastScrollTs = performance.now();
              }
              syncLoop();
            },
            { threshold: 0 }
          )
        : null;
    io?.observe(wrap);

    const onVisibilityChange = () => {
      isTabVisible = !document.hidden;
      syncLoop();
    };

    const onWindowScroll = () => {
      const now = performance.now();
      const nextY = window.scrollY;
      const deltaY = nextY - lastScrollY;
      const dtMs = now - lastScrollTs;
      lastScrollY = nextY;
      lastScrollTs = now;
      if (!isInView || !isTabVisible || isDraggingLocal || prefersReduced) return;
      const sway = computeScrollSwayImpulse(deltaY, dtMs);
      if (sway !== 0) {
        applyLanyardImpulse(physics, sway, 0, 0);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('scroll', onWindowScroll, { passive: true });

    cardGroup.position.copy(physics.cardPos);
    cardGroup.quaternion.copy(physics.cardQuat);
    updateStrapRibbon();
    renderer.render(scene, camera);
    syncLoop();

    return () => {
      disposed = true;
      physicsRef.current = null;
      portraitImg.onload = null;
      logoImg.onload = null;
      if (rafId) window.cancelAnimationFrame(rafId);
      io?.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('scroll', onWindowScroll);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onWindowPointerMove, { capture: true });
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('pointerleave', onWindowPointerLeave);
      document.body.style.userSelect = '';

      holderGeo.dispose();
      faceGeo.dispose();
      ringGeo.dispose();
      swivelGeo.dispose();
      clampGeo.dispose();
      strapGeo.dispose();
      holderMat.dispose();
      frontMat.dispose();
      backMat.dispose();
      metalMat.dispose();
      strapMat.dispose();
      frontTex.dispose();
      backTex.dispose();
      strapTex.dispose();
      grainNormal.dispose();
      fabricNormal.dispose();
      env.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      className={`lanyard-canvas-wrap ${dragging ? 'is-dragging' : ''}`}
      aria-label={copy.hero.lanyardAria}
    >
      <canvas ref={canvasRef} className="lanyard-canvas" />
      <span
        className={`lanyard-hint${interacted ? ' is-hidden' : ''}`}
        aria-hidden="true"
      >
        {copy.hero.lanyardHint}
      </span>
    </div>
  );
}

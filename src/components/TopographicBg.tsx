import { useEffect, useRef } from 'react';
import {
  computeTopoParallaxOffset,
  sampleTopoField,
  sampleTopoRippleOffset,
  type TopoRipple,
} from '../utils/motionHelpers';

const DIVISIONS = 16;
const FRAME_INTERVAL_MS = 32;
const Z_SPEED = 0.12;
const MAX_RIPPLES = 3;
const RIPPLE_TTL_MS = 950;

function lerpEdge(v0: number, v1: number, threshold: number): number {
  const denom = v1 - v0;
  if (Math.abs(denom) < 1e-6) return 0.5;
  return (threshold - v0) / denom;
}

/**
 * Full-viewport procedural Marching Squares isobar contour canvas (reference: alfari.my.id).
 */
export function TopographicBg() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const styles = window.getComputedStyle(document.documentElement);
    const bgColor = styles.getPropertyValue('--col-topo-bg').trim() || '#111110';
    const desktopStroke = styles.getPropertyValue('--col-topo-line').trim() || '#232320';
    const mobileStroke = styles.getPropertyValue('--col-topo-line-mobile').trim() || '#282824';

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let width = 0;
    let height = 0;
    let cellSize = 12;
    let cols = 0;
    let rows = 0;
    let field = new Float32Array(0);
    let time = 0;
    let scrollOffset = 0;
    let lastDrawTs = 0;
    let isVisible = true;
    const ripples: TopoRipple[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      cellSize = width <= 767 ? 16 : 12;
      cols = Math.ceil(width / cellSize) + 1;
      rows = Math.ceil(height / cellSize) + 1;

      const needed = cols * rows;
      if (field.length !== needed) {
        field = new Float32Array(needed);
      }

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      scrollOffset = prefersReduced ? 0 : computeTopoParallaxOffset(window.scrollY, width);
    };

    const drawSegment = (
      ax: number,
      ay: number,
      bx: number,
      by: number
    ) => {
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
    };

    const drawFrame = (nowMs = performance.now()) => {
      ctx.globalAlpha = 1;
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, width, height);

      for (let i = ripples.length - 1; i >= 0; i--) {
        if (nowMs - ripples[i].startMs >= RIPPLE_TTL_MS) {
          ripples.splice(i, 1);
        }
      }
      const hasRipples = !prefersReduced && ripples.length > 0;

      for (let r = 0; r < rows; r++) {
        const screenY = r * cellSize;
        const y = screenY + scrollOffset;
        const rowOffset = r * cols;
        for (let c = 0; c < cols; c++) {
          const cx = c * cellSize;
          let value = sampleTopoField(cx, y, time);
          if (hasRipples) {
            value = Math.min(1, Math.max(0, value + sampleTopoRippleOffset(cx, screenY, nowMs, ripples)));
          }
          field[rowOffset + c] = value;
        }
      }

      ctx.strokeStyle = width <= 767 ? mobileStroke : desktopStroke;
      ctx.lineCap = 'round';

      for (let level = 1; level < DIVISIONS; level++) {
        const threshold = level / DIVISIONS;
        const isMajor = level % 5 === 0;
        ctx.globalAlpha = isMajor ? 0.48 : 0.28;
        ctx.lineWidth = isMajor ? 1 : 0.7;
        ctx.beginPath();

        for (let r = 0; r < rows - 1; r++) {
          const y0 = r * cellSize;
          const y1 = y0 + cellSize;
          const row0 = r * cols;
          const row1 = row0 + cols;

          for (let c = 0; c < cols - 1; c++) {
            const tl = field[row0 + c];
            const tr = field[row0 + c + 1];
            const br = field[row1 + c + 1];
            const bl = field[row1 + c];

            const state =
              (tl >= threshold ? 8 : 0) |
              (tr >= threshold ? 4 : 0) |
              (br >= threshold ? 2 : 0) |
              (bl >= threshold ? 1 : 0);

            if (state === 0 || state === 15) continue;

            const x0 = c * cellSize;
            const x1 = x0 + cellSize;
            const topX = x0 + lerpEdge(tl, tr, threshold) * cellSize;
            const rightY = y0 + lerpEdge(tr, br, threshold) * cellSize;
            const botX = x0 + lerpEdge(bl, br, threshold) * cellSize;
            const leftY = y0 + lerpEdge(tl, bl, threshold) * cellSize;

            switch (state) {
              case 1:
              case 14:
                drawSegment(x0, leftY, botX, y1);
                break;
              case 2:
              case 13:
                drawSegment(botX, y1, x1, rightY);
                break;
              case 3:
              case 12:
                drawSegment(x0, leftY, x1, rightY);
                break;
              case 4:
              case 11:
                drawSegment(topX, y0, x1, rightY);
                break;
              case 5: {
                const center = (tl + tr + br + bl) * 0.25;
                if (center >= threshold) {
                  drawSegment(x0, leftY, topX, y0);
                  drawSegment(botX, y1, x1, rightY);
                } else {
                  drawSegment(x0, leftY, botX, y1);
                  drawSegment(topX, y0, x1, rightY);
                }
                break;
              }
              case 6:
              case 9:
                drawSegment(topX, y0, botX, y1);
                break;
              case 7:
              case 8:
                drawSegment(x0, leftY, topX, y0);
                break;
              case 10: {
                const center = (tl + tr + br + bl) * 0.25;
                if (center >= threshold) {
                  drawSegment(x0, leftY, botX, y1);
                  drawSegment(topX, y0, x1, rightY);
                } else {
                  drawSegment(x0, leftY, topX, y0);
                  drawSegment(botX, y1, x1, rightY);
                }
                break;
              }
            }
          }
        }

        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };

    const loop = (ts: number) => {
      rafId = window.requestAnimationFrame(loop);
      if (!isVisible) return;

      if (!lastDrawTs) {
        lastDrawTs = ts;
        return;
      }

      const elapsedMs = ts - lastDrawTs;
      if (elapsedMs < FRAME_INTERVAL_MS) return;

      const dt = Math.min(elapsedMs * 0.001, 0.1);
      lastDrawTs = ts;
      time += dt * Z_SPEED;
      scrollOffset = computeTopoParallaxOffset(window.scrollY, width);
      drawFrame(ts);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (prefersReduced) return;
      if (
        e.target instanceof Element &&
        e.target.closest('[role="dialog"], input, textarea, select')
      ) {
        return;
      }
      ripples.push({ x: e.clientX, y: e.clientY, startMs: performance.now() });
      if (ripples.length > MAX_RIPPLES) {
        ripples.shift();
      }
    };

    const onVisibility = () => {
      isVisible = !document.hidden;
      if (isVisible) lastDrawTs = 0;
    };

    const onResize = () => {
      resize();
      drawFrame();
    };

    resize();
    drawFrame();

    window.addEventListener('resize', onResize);
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    if (!prefersReduced) {
      rafId = window.requestAnimationFrame(loop);
    }

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('visibilitychange', onVisibility);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return <canvas ref={canvasRef} className="topo-bg-canvas" aria-hidden="true" />;
}

import { useEffect, useRef, useState } from 'react';
import { profile } from '../data/profile';
import { useLanguage } from '../hooks/useLanguage';
import { computePreloaderScale, stepPreloaderProgress } from '../utils/motionHelpers';

const PRELOAD_ASSETS = [
  '/assets/profile.jpg',
  profile.portraitMain,
  profile.portraitAlt,
  '/assets/project-surya-grafika.png',
];

const MIN_SWEEP_MS = 950;
const GUARD_TIMEOUT_MS = 1500;
const REDUCED_GUARD_TIMEOUT_MS = 600;

interface PreloaderProps {
  onExitStart?: () => void;
}

export function Preloader({ onExitStart }: PreloaderProps) {
  const { copy } = useLanguage();
  const [progress, setProgress] = useState(0);
  const [exiting, setExiting] = useState(false);
  const [hidden, setHidden] = useState(false);
  const barRef = useRef<HTMLDivElement | null>(null);
  const onExitStartRef = useRef(onExitStart);

  useEffect(() => {
    onExitStartRef.current = onExitStart;
  }, [onExitStart]);

  useEffect(() => {
    let cancelled = false;
    let completed = false;
    let loaded = 0;
    let targetProgress = 0;
    let visual = 0;
    let lastRounded = 0;
    let elapsedMs = 0;
    let lastTs: number | null = null;
    let rafId = 0;
    let exitTimer = 0;
    let hideTimer = 0;

    const hasFontsApi = typeof document !== 'undefined' && 'fonts' in document && Boolean(document.fonts?.ready);
    const totalItems = PRELOAD_ASSETS.length + (hasFontsApi ? 1 : 0);
    const prefersReduced =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const applyBarScale = (value: number) => {
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${computePreloaderScale(value, 100)})`;
      }
    };

    const complete = () => {
      if (cancelled || completed) return;
      completed = true;
      applyBarScale(100);
      if (lastRounded !== 100) {
        lastRounded = 100;
        setProgress(100);
      }

      if (prefersReduced) {
        setExiting(true);
        onExitStartRef.current?.();
        hideTimer = window.setTimeout(() => {
          if (!cancelled) setHidden(true);
        }, 60);
        return;
      }

      exitTimer = window.setTimeout(() => {
        if (!cancelled) {
          setExiting(true);
          onExitStartRef.current?.();
        }
      }, 160);
      hideTimer = window.setTimeout(() => {
        if (!cancelled) setHidden(true);
      }, 920);
    };

    const markItemLoaded = () => {
      if (cancelled) return;
      loaded += 1;
      targetProgress = Math.min(100, (loaded / totalItems) * 100);
      if (loaded >= totalItems) {
        window.clearTimeout(guardTimer);
        if (prefersReduced) {
          complete();
        }
      }
    };

    const guardTimer = window.setTimeout(
      () => {
        if (cancelled) return;
        targetProgress = 100;
        if (prefersReduced) {
          complete();
        }
      },
      prefersReduced ? REDUCED_GUARD_TIMEOUT_MS : GUARD_TIMEOUT_MS
    );

    PRELOAD_ASSETS.forEach((src) => {
      const img = new Image();
      img.onload = markItemLoaded;
      img.onerror = markItemLoaded;
      img.src = src;
    });

    if (hasFontsApi) {
      document.fonts.ready.then(markItemLoaded, markItemLoaded);
    }

    if (!prefersReduced) {
      const tick = (now: number) => {
        if (cancelled || completed) return;
        const rawDt = lastTs === null ? 16 : now - lastTs;
        lastTs = now;
        const dt = Math.min(32, Math.max(0, rawDt));
        elapsedMs += dt;

        visual = stepPreloaderProgress(visual, targetProgress, elapsedMs, dt, MIN_SWEEP_MS);
        applyBarScale(visual);

        const rounded = Math.round(visual);
        if (rounded !== lastRounded) {
          lastRounded = rounded;
          setProgress(rounded);
        }

        if (visual >= 100) {
          complete();
          return;
        }

        rafId = window.requestAnimationFrame(tick);
      };

      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      window.clearTimeout(guardTimer);
      window.clearTimeout(exitTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (hidden) return null;

  return (
    <div
      className={`welcome-screen-root ${exiting ? 'is-exit' : ''}`}
      role="status"
      aria-label={copy.preloader.loadingAria}
    >
      <div className="welcome-screen-card">
        <div className="welcome-screen-mark">{profile.brandShort[0]}</div>
        <div className="welcome-screen-brand">
          {profile.brandShort}
          <span className="navbar-brand-dot">.</span>
        </div>
        <div
          className="welcome-progress-track"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          aria-label={copy.preloader.progressAria}
        >
          <div ref={barRef} className="welcome-progress-bar" />
        </div>
        <div className="welcome-screen-status">{copy.preloader.status(progress)}</div>
      </div>
    </div>
  );
}

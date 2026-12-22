import { useEffect, useRef, useState } from 'react';
import { profile } from '../data/profile';
import { computePreloaderScale } from '../utils/motionHelpers';

const PRELOAD_ASSETS = [
  '/assets/profile.jpg',
  profile.portraitMain,
  profile.portraitAlt,
  '/assets/project-surya-grafika.png',
];

interface PreloaderProps {
  onExitStart?: () => void;
}

export function Preloader({ onExitStart }: PreloaderProps) {
  const [progress, setProgress] = useState(0);
  const [exiting, setExiting] = useState(false);
  const [hidden, setHidden] = useState(false);
  const onExitStartRef = useRef(onExitStart);

  useEffect(() => {
    onExitStartRef.current = onExitStart;
  }, [onExitStart]);

  useEffect(() => {
    let cancelled = false;
    let finished = false;
    let loaded = 0;

    const finish = () => {
      if (cancelled || finished) return;
      finished = true;
      setProgress(100);
      window.setTimeout(() => {
        if (!cancelled) {
          setExiting(true);
          onExitStartRef.current?.();
        }
      }, 160);
      window.setTimeout(() => {
        if (!cancelled) setHidden(true);
      }, 920);
    };

    const guardTimer = window.setTimeout(finish, 850);

    PRELOAD_ASSETS.forEach((src) => {
      const img = new Image();
      const onDone = () => {
        loaded += 1;
        if (!cancelled) {
          setProgress(Math.min(100, Math.round((loaded / PRELOAD_ASSETS.length) * 100)));
          if (loaded >= PRELOAD_ASSETS.length) {
            window.clearTimeout(guardTimer);
            finish();
          }
        }
      };
      img.onload = onDone;
      img.onerror = onDone;
      img.src = src;
    });

    return () => {
      cancelled = true;
      window.clearTimeout(guardTimer);
    };
  }, []);

  if (hidden) return null;

  const progressScale = computePreloaderScale(progress, 100);

  return (
    <div
      className={`welcome-screen-root ${exiting ? 'is-exit' : ''}`}
      role="status"
      aria-live="polite"
      aria-label="Memuat portofolio"
    >
      <div className="welcome-screen-card">
        <div className="welcome-screen-mark">{profile.brandShort[0]}</div>
        <div className="welcome-screen-brand">
          {profile.brandShort}
          <span className="navbar-brand-dot">.</span>
        </div>
        <div className="welcome-progress-track">
          <div
            className="welcome-progress-bar"
            style={{ transform: `scaleX(${progressScale})` }}
          />
        </div>
        <div className="welcome-screen-status">Memuat... {progress}%</div>
      </div>
    </div>
  );
}

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { useLanguage } from '../hooks/useLanguage';
import { useSoundFx } from '../hooks/useSoundFx';
import { triggerHaptic } from '../utils/haptics';
import { computeFolderTilt } from '../utils/motionHelpers';

interface GlassFolderProps {
  label: string;
  count: number;
  previews: string[];
  onOpen: () => void;
}

export function GlassFolder({
  label,
  count,
  previews,
  onOpen,
}: GlassFolderProps) {
  const { copy } = useLanguage();
  const { playClick, playHover } = useSoundFx();
  const rootRef = useRef<HTMLButtonElement | null>(null);
  const [entered, setEntered] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return prefersReduced || typeof IntersectionObserver === 'undefined';
  });
  const [peeking, setPeeking] = useState(false);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const isTouchOrNarrow = window.matchMedia(
      '(hover: none), (pointer: coarse), (max-width: 767px)'
    ).matches;
    if (!isTouchOrNarrow) return;

    const observer = new IntersectionObserver(
      ([entry]) => setPeeking(Boolean(entry?.isIntersecting)),
      { rootMargin: '-25% 0px -25% 0px', threshold: 0.25 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (entered) return;
    const el = rootRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setEntered(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [entered]);

  const handlePointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const el = rootRef.current;
    if (!el) return;
    if (
      !window.matchMedia('(pointer: fine)').matches ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const { px, py, specX, specY } = computeFolderTilt(
      e.clientX,
      e.clientY,
      el.getBoundingClientRect()
    );
    el.style.setProperty('--gf-px', px.toFixed(3));
    el.style.setProperty('--gf-py', py.toFixed(3));
    el.style.setProperty('--gf-spec-x', `${specX.toFixed(1)}%`);
    el.style.setProperty('--gf-spec-y', `${specY.toFixed(1)}%`);
  };

  const handlePointerReset = () => {
    const el = rootRef.current;
    if (!el) return;
    el.style.setProperty('--gf-px', '0');
    el.style.setProperty('--gf-py', '0');
  };

  const visiblePreviews = previews.slice(0, 3);

  return (
    <button
      ref={rootRef}
      type="button"
      className="gf-root"
      data-entered={entered ? 'true' : 'false'}
      data-peek={peeking ? 'true' : 'false'}
      onMouseEnter={playHover}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerReset}
      onPointerCancel={handlePointerReset}
      onClick={() => {
        playClick();
        triggerHaptic(10);
        onOpen();
      }}
      aria-label={copy.experience.openFolderAria(label, count)}
    >
      <div className="gf-scene">
        <div className="gf-tilt">
          <div className="gf-back">
            <div className="gf-tab" aria-hidden="true" />
            <div className="gf-papers" aria-hidden="true">
              {visiblePreviews.map((src, idx) => {
                const slotClass =
                  visiblePreviews.length === 1
                    ? 'gf-paper--2'
                    : visiblePreviews.length === 2
                      ? idx === 0
                        ? 'gf-paper--0'
                        : 'gf-paper--1'
                      : `gf-paper--${idx}`;
                return (
                  <div key={src} className={`gf-paper ${slotClass}`}>
                    <img src={src} alt="" loading="lazy" />
                  </div>
                );
              })}
            </div>
            <div className="gf-front">
              <span className="gf-spec" aria-hidden="true" />
              <div className="gf-front-label">{label}</div>
              <div className="gf-count-badge">{count}</div>
            </div>
          </div>
        </div>
      </div>
    </button>
  );
}

import { useCallback, useEffect, useRef, useState, type FocusEvent, type PointerEvent } from 'react';
import { profile } from '../data/profile';
import { useSoundFx } from '../hooks/useSoundFx';
import { clamp } from '../utils/aboutReveal';
import { triggerHaptic } from '../utils/haptics';

interface AboutSectionProps {
  onNavigateSection: (sectionId: string) => void;
}

interface RevealState {
  x: number;
  y: number;
  r: number;
  alpha: number;
  rimAlpha: number;
}

interface HoverState {
  active: boolean;
  x: number;
  y: number;
}

function renderParagraphWithLead(paragraph: string, highlight: string, isFirst: boolean) {
  if (!isFirst || !highlight) return paragraph;
  const idx = paragraph.indexOf(highlight);
  if (idx === -1) return paragraph;
  return (
    <>
      {paragraph.slice(0, idx)}
      <strong>{highlight}</strong>
      {paragraph.slice(idx + highlight.length)}
    </>
  );
}

export function AboutSection({ onNavigateSection }: AboutSectionProps) {
  const { playClick, playHover, playFlip } = useSoundFx();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number>(0);
  const hoverRef = useRef<HoverState>({ active: false, x: 0, y: 0 });
  const touchDownRef = useRef<{ x: number; y: number; ts: number } | null>(null);
  const [touchMode, setTouchMode] = useState<'idle' | 'tap-on' | 'tap-off'>('idle');
  const [touchHintDismissed, setTouchHintDismissed] = useState(false);
  const currentRef = useRef<RevealState>({
    x: 0,
    y: 0,
    r: 0,
    alpha: 0,
    rimAlpha: 0,
  });
  const targetRef = useRef<RevealState>({
    x: 0,
    y: 0,
    r: 0,
    alpha: 0,
    rimAlpha: 0,
  });

  const applyVars = useCallback((state: RevealState) => {
    const el = stageRef.current;
    if (!el) return;
    el.style.setProperty('--reveal-x', `${state.x.toFixed(1)}px`);
    el.style.setProperty('--reveal-y', `${state.y.toFixed(1)}px`);
    el.style.setProperty('--reveal-r', `${Math.max(state.r, 1).toFixed(1)}px`);
    el.style.setProperty('--reveal-alpha', state.alpha.toFixed(3));
    el.style.setProperty('--rim-alpha', state.rimAlpha.toFixed(3));
    el.style.setProperty('--base-mask-inner', `rgba(0, 0, 0, ${(1 - state.alpha).toFixed(3)})`);
    el.style.setProperty('--base-mask-mid', `rgba(0, 0, 0, ${(1 - state.alpha * 0.72).toFixed(3)})`);
  }, []);

  const scheduleAnimation = useCallback(() => {
    if (rafRef.current) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      currentRef.current = { ...targetRef.current };
      applyVars(currentRef.current);
      return;
    }

    const tick = () => {
      const cur = currentRef.current;
      const tgt = targetRef.current;
      const posEase = 0.22;
      const radEase = 0.16;

      cur.x += (tgt.x - cur.x) * posEase;
      cur.y += (tgt.y - cur.y) * posEase;
      cur.r += (tgt.r - cur.r) * radEase;
      cur.alpha += (tgt.alpha - cur.alpha) * radEase;
      cur.rimAlpha += (tgt.rimAlpha - cur.rimAlpha) * radEase;

      applyVars(cur);

      const settled =
        Math.abs(tgt.x - cur.x) < 0.25 &&
        Math.abs(tgt.y - cur.y) < 0.25 &&
        Math.abs(tgt.r - cur.r) < 0.25 &&
        Math.abs(tgt.alpha - cur.alpha) < 0.01 &&
        Math.abs(tgt.rimAlpha - cur.rimAlpha) < 0.01;

      if (settled) {
        currentRef.current = { ...tgt };
        applyVars(cur);
        rafRef.current = 0;
        return;
      }

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
  }, [applyVars]);

  const recomputeTarget = useCallback(
    (snapOrigin = false) => {
      const el = stageRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const hover = hoverRef.current;
      const hoverR = clamp(rect.width * 0.34, 96, 132);
      const anchorX = hover.active ? hover.x : rect.width * 0.5;
      const anchorY = hover.active ? hover.y : rect.height * 0.44;

      if (snapOrigin && currentRef.current.alpha < 0.05) {
        currentRef.current.x = anchorX;
        currentRef.current.y = anchorY;
      }

      targetRef.current = {
        x: anchorX,
        y: anchorY,
        r: hover.active ? hoverR : 0,
        alpha: hover.active ? 1 : 0,
        rimAlpha: hover.active ? 1 : 0,
      };

      el.dataset.spiderMode = hover.active ? 'hover' : touchMode;
      scheduleAnimation();
    },
    [scheduleAnimation, touchMode]
  );

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const readingObserver = new IntersectionObserver(
      ([entry]) => {
        const isVisible = Boolean(entry?.isIntersecting);
        stage.classList.toggle('is-reading-focus', isVisible);
        if (!isVisible) {
          setTouchMode('idle');
        }
      },
      { threshold: 0.45 }
    );

    readingObserver.observe(stage);

    const mql = window.matchMedia('(max-width: 900px), (hover: none), (pointer: coarse)');
    const onViewportChange = () => {
      if (!mql.matches) {
        setTouchMode('idle');
      }
    };
    mql.addEventListener('change', onViewportChange);

    return () => {
      readingObserver.disconnect();
      mql.removeEventListener('change', onViewportChange);
      stage.classList.remove('is-reading-focus');
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
  }, []);

  const isTouchLikeViewport = () =>
    typeof window !== 'undefined' &&
    window.matchMedia('(max-width: 900px), (hover: none), (pointer: coarse)').matches;

  const updateFromPointer = (e: PointerEvent<HTMLDivElement>, snapOrigin: boolean) => {
    if (e.pointerType !== 'mouse' || isTouchLikeViewport()) return;
    if (touchMode !== 'idle') {
      setTouchMode('idle');
    }
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    hoverRef.current = {
      active: true,
      x: clamp(e.clientX - rect.left, 0, rect.width),
      y: clamp(e.clientY - rect.top, 0, rect.height),
    };
    recomputeTarget(snapOrigin);
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || isTouchLikeViewport()) {
      touchDownRef.current = { x: e.clientX, y: e.clientY, ts: performance.now() };
      return;
    }
    updateFromPointer(e, true);
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.pointerType === 'mouse' && !isTouchLikeViewport()) || !touchDownRef.current) return;
    const down = touchDownRef.current;
    touchDownRef.current = null;
    const dist = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const elapsed = performance.now() - down.ts;
    if (dist < 14 && elapsed < 380) {
      setTouchMode((prev) => (prev === 'tap-on' ? 'tap-off' : 'tap-on'));
      setTouchHintDismissed(true);
      playFlip();
      triggerHaptic(12);
    }
  };

  const handlePointerLeave = () => {
    touchDownRef.current = null;
    if (!hoverRef.current.active) return;
    hoverRef.current = { ...hoverRef.current, active: false };
    recomputeTarget(false);
  };

  const handleFocus = (e: FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.matches(':focus-visible')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    hoverRef.current = {
      active: true,
      x: rect.width * 0.56,
      y: rect.height * 0.44,
    };
    recomputeTarget(true);
  };

  return (
    <section id="About" className="about-root-section">
      <div className="section-inner">
        <div className="section-header-center about-header">
          <h2 className="section-display-title">About Me</h2>
        </div>

        <div className="about-stage">
          <div className="about-intro">
            <h3 className="about-name-stack">
              <span className="about-greeting">{profile.aboutGreeting}</span>
              {profile.aboutNameLines.map((line) => (
                <span key={line} className="about-name-line">
                  {line}
                </span>
              ))}
            </h3>
            <button
              type="button"
              className="btn-primary about-cta-primary"
              onMouseEnter={playHover}
              onClick={() => {
                playClick();
                onNavigateSection('Contact');
              }}
            >
              <span>Hubungi Saya</span>
            </button>
          </div>

          <div className="about-portrait-col">
            <div
              ref={stageRef}
              className="about-portrait-stage"
              data-spider-mode={touchMode}
              tabIndex={0}
              role="img"
              aria-label={`Potret interaktif ${profile.fullName} dengan efek reveal armor Iron Man Mark 85`}
              onPointerEnter={(e) => updateFromPointer(e, true)}
              onPointerMove={(e) => updateFromPointer(e, false)}
              onPointerDown={handlePointerDown}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerLeave}
              onPointerCancel={handlePointerLeave}
              onFocus={handleFocus}
              onBlur={handlePointerLeave}
            >
              <img
                src={profile.portraitMain}
                alt={profile.fullName}
                className="about-portrait-base"
                draggable={false}
              />
              <img
                src={profile.portraitAlt}
                alt=""
                className="about-portrait-spider"
                aria-hidden="true"
                draggable={false}
              />
              <span
                className="about-portrait-spider-rim"
                aria-hidden="true"
                style={{
                  WebkitMaskImage: `url(${profile.portraitAlt})`,
                  maskImage: `url(${profile.portraitAlt})`,
                }}
              />
            </div>
            <span
              className={`about-portrait-hint${touchHintDismissed ? ' is-hidden' : ''}`}
              aria-hidden="true"
            >
              Tap foto
            </span>
          </div>

          <div className="about-bio">
            <div className="about-paragraphs">
              {profile.aboutParagraphs.map((para, idx) => (
                <p key={idx} className="about-paragraph">
                  {renderParagraphWithLead(para, profile.aboutLeadHighlight, idx === 0)}
                </p>
              ))}
            </div>
            <button
              type="button"
              className="btn-secondary about-cta-secondary"
              onMouseEnter={playHover}
              onClick={() => {
                playClick();
                onNavigateSection('Portofolio');
              }}
            >
              <span>Lihat Projek</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

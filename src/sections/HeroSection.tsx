import { useEffect, useState } from 'react';
import { Github, Instagram, Music2 } from 'lucide-react';
import { Lanyard3D } from '../components/Lanyard3D';
import { profile } from '../data/profile';
import { useLanguage } from '../hooks/useLanguage';
import { useSoundFx } from '../hooks/useSoundFx';
import { computeCipherText } from '../utils/motionHelpers';

interface HeroSectionProps {
  onNavigateSection: (sectionId: string) => void;
  heroReady?: boolean;
}

const ROLE_HOLD_MS = 2600;
const DECODE_DURATION_MS = 320;

export function HeroSection({ onNavigateSection, heroReady = true }: HeroSectionProps) {
  const { copy } = useLanguage();
  const { playClick, playHover } = useSoundFx();
  const [roleText, setRoleText] = useState(copy.hero.roles[0]);

  useEffect(() => {
    const roles = copy.hero.roles;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setRoleText(roles[0]);
    if (prefersReduced || roles.length <= 1) {
      return;
    }

    let roleIdx = 0;
    let frameTick = 0;
    let holdTimer = 0;
    let rafId = 0;
    let cancelled = false;

    const scheduleNext = () => {
      holdTimer = window.setTimeout(() => {
        if (cancelled) return;
        const nextIdx = (roleIdx + 1) % roles.length;
        const target = roles[nextIdx];
        const startedAt = performance.now();

        const step = (now: number) => {
          if (cancelled) return;
          const progress = Math.min(1, (now - startedAt) / DECODE_DURATION_MS);
          frameTick += 1;
          setRoleText(computeCipherText(target, progress, frameTick));

          if (progress < 1) {
            rafId = window.requestAnimationFrame(step);
          } else {
            roleIdx = nextIdx;
            setRoleText(target);
            scheduleNext();
          }
        };

        rafId = window.requestAnimationFrame(step);
      }, ROLE_HOLD_MS);
    };

    scheduleNext();

    return () => {
      cancelled = true;
      window.clearTimeout(holdTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [copy.hero.roles]);

  const renderSocialIcon = (id: 'github' | 'instagram' | 'tiktok') => {
    if (id === 'github') return <Github size={21} />;
    if (id === 'instagram') return <Instagram size={21} />;
    return <Music2 size={21} />;
  };

  return (
    <section id="Home" className="hero-root-section">
      <div className="hero-inner">
        <div className="hero-content">
          <h1 className="hero-title hero-reveal">{profile.fullName}</h1>

          <div className="hero-typewriter hero-reveal" aria-live="polite">
            <span>{roleText}</span>
            <span className="hero-typewriter-caret" aria-hidden="true" />
          </div>

          <p className="hero-description hero-reveal">{copy.hero.bio}</p>

          <div className="hero-cta-row hero-reveal">
            <button
              type="button"
              className="btn-primary"
              onMouseEnter={playHover}
              onClick={() => {
                playClick();
                onNavigateSection('Portofolio');
              }}
            >
              {copy.hero.primaryCta}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onMouseEnter={playHover}
              onClick={() => {
                playClick();
                onNavigateSection('Contact');
              }}
            >
              {copy.hero.secondaryCta}
            </button>
          </div>

          <div className="hero-social-row hero-reveal">
            {profile.socials.map((social) => {
              const isPlaceholder = social.url === '#';
              return (
                <a
                  key={social.id}
                  href={social.url}
                  target={isPlaceholder ? undefined : '_blank'}
                  rel={isPlaceholder ? undefined : 'noreferrer'}
                  aria-disabled={isPlaceholder ? true : undefined}
                  className={`hero-social-btn${isPlaceholder ? ' is-placeholder' : ''}`}
                  aria-label={social.name}
                  title={`${social.name} (${social.handle})`}
                  onMouseEnter={playHover}
                  onClick={isPlaceholder ? (e) => e.preventDefault() : undefined}
                >
                  {renderSocialIcon(social.id)}
                </a>
              );
            })}
          </div>
        </div>

        <div className="hero-lanyard-spacer" aria-hidden="true" />
      </div>

      <div className="hero-lanyard-stage">
        <Lanyard3D heroReady={heroReady} />
      </div>
    </section>
  );
}

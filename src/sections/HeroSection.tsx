import { useEffect, useState } from 'react';
import { Github, Instagram, Music2 } from 'lucide-react';
import { Lanyard3D } from '../components/Lanyard3D';
import { profile } from '../data/profile';
import { useSoundFx } from '../hooks/useSoundFx';

interface HeroSectionProps {
  onNavigateSection: (sectionId: string) => void;
}

export function HeroSection({ onNavigateSection }: HeroSectionProps) {
  const { playClick, playHover } = useSoundFx();
  const [roleIndex, setRoleIndex] = useState(0);
  const [typedText, setTypedText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const currentRole = profile.roles[roleIndex % profile.roles.length];
    let delay = isDeleting ? 34 : 68;

    if (!isDeleting && typedText === currentRole) {
      delay = 1650;
    } else if (isDeleting && typedText === '') {
      delay = 360;
    }

    const timer = window.setTimeout(() => {
      if (!isDeleting && typedText === currentRole) {
        setIsDeleting(true);
      } else if (isDeleting && typedText === '') {
        setIsDeleting(false);
        setRoleIndex((prev) => (prev + 1) % profile.roles.length);
      } else {
        setTypedText(
          isDeleting
            ? currentRole.slice(0, typedText.length - 1)
            : currentRole.slice(0, typedText.length + 1)
        );
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [typedText, isDeleting, roleIndex]);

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
            <span>{typedText}</span>
            <span className="hero-typewriter-caret" aria-hidden="true" />
          </div>

          <p className="hero-description hero-reveal">{profile.heroBio}</p>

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
              Lihat Projek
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
              Hubungi Saya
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
        <Lanyard3D />
      </div>
    </section>
  );
}

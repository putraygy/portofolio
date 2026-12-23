import { ArrowUp } from 'lucide-react';
import { profile } from '../data/profile';
import { useLanguage } from '../hooks/useLanguage';
import { useSoundFx } from '../hooks/useSoundFx';

interface FooterProps {
  onNavigateSection: (sectionId: string) => void;
  onScrollTop: () => void;
}

export function Footer({ onNavigateSection, onScrollTop }: FooterProps) {
  const { copy } = useLanguage();
  const { playClick } = useSoundFx();

  const handleNav = (id: string) => {
    playClick();
    onNavigateSection(id);
  };

  return (
    <footer className="footer-root">
      <div className="section-inner">
        <div className="footer-top">
          <div>
            <div className="footer-brand-title">
              {profile.brandShort}
              <span className="navbar-brand-dot">.</span>
            </div>
            <p className="footer-brand-desc">{copy.footer.desc}</p>
          </div>

          <div>
            <h3 className="footer-col-title">{copy.footer.navHeading}</h3>
            <ul className="footer-link-list">
              {[
                { id: 'Home', label: copy.nav.home },
                { id: 'About', label: copy.nav.about },
                { id: 'Portofolio', label: copy.nav.portfolio },
                { id: 'Contact', label: copy.nav.contact },
              ].map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="footer-link"
                    onClick={() => handleNav(item.id)}
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="footer-col-title">{copy.footer.connectHeading}</h3>
            <ul className="footer-link-list">
              <li>
                <a href={`mailto:${profile.email}`} className="footer-link">
                  {profile.email}
                </a>
              </li>
              {profile.socials.map((s) => {
                const isPlaceholder = s.url === '#';
                return (
                  <li key={s.id}>
                    <a
                      href={s.url}
                      target={isPlaceholder ? undefined : '_blank'}
                      rel={isPlaceholder ? undefined : 'noreferrer'}
                      aria-disabled={isPlaceholder ? true : undefined}
                      className={`footer-link${isPlaceholder ? ' footer-link--muted' : ''}`}
                      onClick={isPlaceholder ? (e) => e.preventDefault() : undefined}
                    >
                      {s.name} ({s.handle})
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <span>
            © {profile.year} {profile.brandShort}. All rights reserved.
          </span>
          <button
            type="button"
            className="footer-top-btn"
            onClick={() => {
              playClick();
              onScrollTop();
            }}
          >
            <ArrowUp size={17} />
            {copy.footer.backToTop}
          </button>
        </div>
      </div>
    </footer>
  );
}

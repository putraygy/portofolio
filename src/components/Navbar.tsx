import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Menu, Terminal, Volume2, VolumeX, X } from 'lucide-react';
import { LiquidGlass } from './LiquidGlass';
import { profile } from '../data/profile';
import { useLanguage } from '../hooks/useLanguage';
import { useSoundFx } from '../hooks/useSoundFx';
import { triggerHaptic } from '../utils/haptics';

const NAV_IDS = ['Home', 'About', 'Portofolio', 'Contact'] as const;

interface NavbarProps {
  onNavigateSection: (sectionId: string) => void;
  onOpenTerminal: () => void;
  isDetailPage: boolean;
}

export function Navbar({ onNavigateSection, onOpenTerminal, isDetailPage }: NavbarProps) {
  const { lang, toggleLang, copy } = useLanguage();
  const { muted, toggleMute, playClick, playHover } = useSoundFx();
  const navItems = [
    { id: NAV_IDS[0], label: copy.nav.home },
    { id: NAV_IDS[1], label: copy.nav.about },
    { id: NAV_IDS[2], label: copy.nav.portfolio },
    { id: NAV_IDS[3], label: copy.nav.contact },
  ];
  const [activeId, setActiveId] = useState<string>('Home');
  const [mobileOpen, setMobileOpen] = useState(false);

  const linkRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pillStyle, setPillStyle] = useState<{ left: number; width: number; opacity: number }>({
    left: 0,
    width: 0,
    opacity: 0,
  });

  // Scroll spy for active section pill
  useEffect(() => {
    if (isDetailPage) {
      setActiveId('Portofolio');
      return;
    }

    const handleScroll = () => {
      const marker = window.scrollY + window.innerHeight * 0.34;
      let current: string = 'Home';
      for (const id of NAV_IDS) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= marker) {
          current = id;
        }
      }
      setActiveId(current);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isDetailPage]);

  // Measure sliding pill position
  useLayoutEffect(() => {
    const updatePill = () => {
      const target = linkRefs.current[activeId];
      if (!target) {
        setPillStyle((prev) => ({ ...prev, opacity: 0 }));
        return;
      }
      setPillStyle({
        left: target.offsetLeft,
        width: target.offsetWidth,
        opacity: 1,
      });
    };

    updatePill();
    window.addEventListener('resize', updatePill);
    return () => window.removeEventListener('resize', updatePill);
  }, [activeId]);

  const handleNavClick = (sectionId: string) => {
    playClick();
    setMobileOpen(false);
    setActiveId(sectionId);
    onNavigateSection(sectionId);
  };

  const handleToggleLang = () => {
    playClick();
    triggerHaptic(8);
    toggleLang();
  };

  return (
    <header className="navbar-root">
      {/* Desktop Floating Pill */}
      <LiquidGlass className="navbar-container">
        <nav className="navbar-desktop-links" aria-label={copy.nav.mainAria}>
          <span
            className="navbar-active-pill"
            aria-hidden="true"
            style={{
              transform: `translateX(${pillStyle.left}px)`,
              width: `${pillStyle.width}px`,
              opacity: pillStyle.opacity,
            }}
          />
          {navItems.map((item) => (
            <button
              key={item.id}
              ref={(el) => {
                linkRefs.current[item.id] = el;
              }}
              type="button"
              className={`navbar-link ${activeId === item.id ? 'is-active' : ''}`}
              onMouseEnter={playHover}
              onClick={() => handleNavClick(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <span className="navbar-divider" aria-hidden="true" />

        <button
          type="button"
          className="navbar-lang-btn"
          onClick={handleToggleLang}
          aria-label={copy.nav.langToggleAria}
          title={copy.nav.langToggleAria}
        >
          {lang.toUpperCase()}
        </button>

        <button
          type="button"
          className="navbar-icon-btn"
          onClick={() => {
            playClick();
            onOpenTerminal();
          }}
          aria-label={copy.nav.terminalAria}
          title={copy.nav.terminalTitle}
        >
          <Terminal size={18} />
        </button>

        <button
          type="button"
          className={`navbar-icon-btn ${muted ? 'is-muted' : ''}`}
          onClick={toggleMute}
          aria-label={muted ? copy.nav.unmuteAria : copy.nav.muteAria}
          title={muted ? copy.nav.unmuteAria : copy.nav.muteAria}
        >
          {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
        </button>
      </LiquidGlass>

      {/* Mobile Full-Width Pill */}
      <LiquidGlass className="navbar-mobile-bar">
        <button
          type="button"
          className="navbar-brand"
          onClick={() => handleNavClick('Home')}
        >
          {profile.brandShort}
          <span className="navbar-brand-dot">.</span>
        </button>

        <div className="navbar-mobile-actions">
          <button
            type="button"
            className="navbar-lang-btn"
            onClick={handleToggleLang}
            aria-label={copy.nav.langToggleAria}
          >
            {lang.toUpperCase()}
          </button>
          <button
            type="button"
            className="navbar-icon-btn"
            onClick={() => {
              playClick();
              setMobileOpen(false);
              onOpenTerminal();
            }}
            aria-label={copy.nav.terminalAria}
          >
            <Terminal size={17} />
          </button>
          <button
            type="button"
            className={`navbar-icon-btn ${muted ? 'is-muted' : ''}`}
            onClick={toggleMute}
            aria-label={muted ? copy.nav.unmuteAria : copy.nav.muteAria}
          >
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          <button
            type="button"
            className="navbar-icon-btn"
            onClick={() => {
              playClick();
              setMobileOpen((prev) => !prev);
            }}
            aria-label={copy.nav.menuAria}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </LiquidGlass>

      {/* Mobile Dropdown Menu */}
      <LiquidGlass variant="panel" className={`navbar-mobile-menu ${mobileOpen ? 'is-open' : ''}`}>
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`navbar-mobile-link ${activeId === item.id ? 'is-active' : ''}`}
            onClick={() => handleNavClick(item.id)}
          >
            <span>{item.label}</span>
          </button>
        ))}
        <button
          type="button"
          className="btn-primary navbar-mobile-cta"
          onClick={() => handleNavClick('Contact')}
        >
          {copy.nav.mobileCta}
        </button>
      </LiquidGlass>
    </header>
  );
}

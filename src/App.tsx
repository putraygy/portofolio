import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { Preloader } from './components/Preloader';
import { TopographicBg } from './components/TopographicBg';
import { ScrollProgressBar } from './components/ScrollProgressBar';
import { Navbar } from './components/Navbar';
import { HomePage } from './pages/HomePage';
import type { PortfolioTabKey } from './sections/ExperienceSection';
import { LanguageProvider } from './hooks/useLanguage';
import { SoundProvider } from './hooks/useSoundFx';
import { useCursorGlow } from './hooks/useCursorGlow';
import { useLenis } from './hooks/useLenis';

const ProjectDetailPage = lazy(() =>
  import('./pages/ProjectDetailPage').then((m) => ({ default: m.ProjectDetailPage }))
);
const MiniTerminal = lazy(() =>
  import('./components/MiniTerminal').then((m) => ({ default: m.MiniTerminal }))
);

function getProjectSlugFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/project\/(.+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

function runWithViewTransition(update: () => void) {
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => unknown;
  };
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!prefersReduced && typeof doc.startViewTransition === 'function') {
    doc.startViewTransition(() => {
      flushSync(update);
    });
    return;
  }
  update();
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname);
  const [activeTab, setActiveTab] = useState<PortfolioTabKey>('projects');
  const [pendingHash, setPendingHash] = useState<string | undefined>(
    () => window.location.hash || undefined
  );
  const [preloaderLeaving, setPreloaderLeaving] = useState(false);
  const [terminalOpen, setTerminalOpen] = useState(false);

  const { scrollTo } = useLenis();
  useCursorGlow();

  const handlePreloaderExitStart = useCallback(() => {
    setPreloaderLeaving(true);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setTerminalOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setPathname(window.location.pathname);
      setPendingHash(window.location.hash || undefined);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const projectSlug = getProjectSlugFromPath(pathname);

  const handleOpenProject = useCallback((slug: string) => {
    const nextPath = `/project/${encodeURIComponent(slug)}`;
    runWithViewTransition(() => {
      window.history.pushState({ fromPortfolio: true }, '', nextPath);
      setPathname(nextPath);
      setPendingHash(undefined);
    });
  }, []);

  const handleNavigateSection = useCallback(
    (sectionId: string) => {
      if (getProjectSlugFromPath(window.location.pathname)) {
        window.history.pushState({}, '', `/#${sectionId}`);
        setPathname('/');
        setPendingHash(`#${sectionId}`);
        return;
      }

      const target = document.getElementById(sectionId);
      if (target) {
        scrollTo(target, sectionId === 'Home' ? 0 : -68);
        window.history.replaceState({}, '', `#${sectionId}`);
      }
    },
    [scrollTo]
  );

  const handleBackToPortfolio = useCallback(() => {
    runWithViewTransition(() => {
      window.history.pushState({}, '', '/#Portofolio');
      setPathname('/');
      setPendingHash('#Portofolio');
    });
  }, []);

  const handleScrollTop = useCallback(() => {
    scrollTo(0, 0);
  }, [scrollTo]);

  return (
    <LanguageProvider>
      <SoundProvider>
        <Preloader onExitStart={handlePreloaderExitStart} />
        <ScrollProgressBar />
        <TopographicBg />

        <div className="app-shell">
          <Navbar
            onNavigateSection={handleNavigateSection}
            onOpenTerminal={() => setTerminalOpen(true)}
            isDetailPage={Boolean(projectSlug)}
          />

          {projectSlug ? (
            <Suspense fallback={null}>
              <ProjectDetailPage slug={projectSlug} onBack={handleBackToPortfolio} />
            </Suspense>
          ) : (
            <HomePage
              activeTab={activeTab}
              onChangeTab={setActiveTab}
              onNavigateSection={handleNavigateSection}
              onScrollTop={handleScrollTop}
              onOpenProject={handleOpenProject}
              initialHash={pendingHash}
              heroReady={preloaderLeaving}
            />
          )}
        </div>

        {terminalOpen && (
          <Suspense fallback={null}>
            <MiniTerminal
              open={terminalOpen}
              onClose={() => setTerminalOpen(false)}
              onNavigateSection={handleNavigateSection}
              onChangeTab={setActiveTab}
              onOpenProject={handleOpenProject}
            />
          </Suspense>
        )}
      </SoundProvider>
    </LanguageProvider>
  );
}

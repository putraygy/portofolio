import { useCallback, useEffect, useState } from 'react';
import { Preloader } from './components/Preloader';
import { TopographicBg } from './components/TopographicBg';
import { Navbar } from './components/Navbar';
import { HomePage } from './pages/HomePage';
import { ProjectDetailPage } from './pages/ProjectDetailPage';
import type { PortfolioTabKey } from './sections/ExperienceSection';
import { SoundProvider } from './hooks/useSoundFx';
import { useCursorGlow } from './hooks/useCursorGlow';
import { useLenis } from './hooks/useLenis';

function getProjectSlugFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/project\/(.+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname);
  const [activeTab, setActiveTab] = useState<PortfolioTabKey>('projects');
  const [pendingHash, setPendingHash] = useState<string | undefined>(
    () => window.location.hash || undefined
  );
  const [preloaderLeaving, setPreloaderLeaving] = useState(false);

  const { scrollTo } = useLenis();
  useCursorGlow();

  const handlePreloaderExitStart = useCallback(() => {
    setPreloaderLeaving(true);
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
    window.history.pushState({ fromPortfolio: true }, '', nextPath);
    setPathname(nextPath);
    setPendingHash(undefined);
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
    window.history.pushState({}, '', '/#Portofolio');
    setPathname('/');
    setPendingHash('#Portofolio');
  }, []);

  const handleScrollTop = useCallback(() => {
    scrollTo(0, 0);
  }, [scrollTo]);

  return (
    <SoundProvider>
      <Preloader onExitStart={handlePreloaderExitStart} />
      <TopographicBg />

      <div className="app-shell">
        <Navbar
          onNavigateSection={handleNavigateSection}
          isDetailPage={Boolean(projectSlug)}
        />

        {projectSlug ? (
          <ProjectDetailPage slug={projectSlug} onBack={handleBackToPortfolio} />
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
    </SoundProvider>
  );
}

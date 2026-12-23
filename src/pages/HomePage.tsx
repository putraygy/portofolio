import { lazy, Suspense, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { HeroSection } from '../sections/HeroSection';
import { AboutSection } from '../sections/AboutSection';
import { ExperienceSection, type PortfolioTabKey } from '../sections/ExperienceSection';
import { SpotifySection } from '../sections/SpotifySection';
import { PortfolioSection } from '../sections/PortfolioSection';
import { Footer } from '../components/Footer';

const ContactSection = lazy(() =>
  import('../sections/ContactSection').then((m) => ({ default: m.ContactSection }))
);

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

interface HomePageProps {
  activeTab: PortfolioTabKey;
  onChangeTab: (tab: PortfolioTabKey) => void;
  onNavigateSection: (sectionId: string) => void;
  onScrollTop: () => void;
  onOpenProject: (slug: string) => void;
  initialHash?: string;
  heroReady?: boolean;
}

export function HomePage({
  activeTab,
  onChangeTab,
  onNavigateSection,
  onScrollTop,
  onOpenProject,
  initialHash,
  heroReady = true,
}: HomePageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Scroll to initial hash if coming back from a detail page
  useEffect(() => {
    if (!initialHash) return;
    const id = initialHash.replace('#', '');
    const timer = window.setTimeout(() => {
      onNavigateSection(id);
      ScrollTrigger.refresh();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [initialHash, onNavigateSection]);

  // Hero entrance synchronized with preloader curtain exit
  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !containerRef.current) return;

    const ctx = gsap.context(() => {
      if (!heroReady) {
        gsap.set('.hero-reveal', { y: 26, opacity: 0 });
        return;
      }

      gsap.fromTo(
        '.hero-reveal',
        { y: 26, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.7,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          overwrite: 'auto',
        }
      );
    }, containerRef);

    return () => ctx.revert();
  }, [heroReady]);

  // One-shot ScrollTrigger section reveals (leaves .about-portrait-stage untouched for M1)
  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !containerRef.current) return;

    const ctx = gsap.context(() => {
      gsap.from('.about-header, .about-intro, .about-bio', {
        y: 40,
        opacity: 0,
        duration: 0.72,
        stagger: 0.1,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '#About',
          start: 'top 85%',
          once: true,
        },
      });

      gsap.from('.about-portrait-col', {
        y: 28,
        opacity: 0,
        duration: 0.78,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '#About',
          start: 'top 88%',
          once: true,
        },
      });

      gsap.from('.exp-col-title, .exp-row', {
        y: 36,
        opacity: 0,
        duration: 0.68,
        stagger: 0.075,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '.experience-section',
          start: 'top 82%',
          once: true,
        },
      });

      gsap.from('.spotify-card', {
        y: 20,
        opacity: 0,
        duration: 0.65,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '.spotify-section',
          start: 'top 85%',
          once: true,
        },
      });

      gsap.from('.portfolio-header-row > *', {
        y: 36,
        opacity: 0,
        duration: 0.68,
        stagger: 0.1,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '#Portofolio',
          start: 'top 82%',
          once: true,
        },
      });

      gsap.from('.portfolio-panel-root > *', {
        y: 24,
        opacity: 0,
        duration: 0.52,
        stagger: 0.045,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '#Portofolio',
          start: 'top 76%',
          once: true,
        },
      });

      gsap.from('.contact-section-header, .contact-panel', {
        y: 40,
        opacity: 0,
        duration: 0.72,
        stagger: 0.12,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '#Contact',
          start: 'top 82%',
          once: true,
        },
      });
    }, containerRef);

    return () => ctx.revert();
  }, []);

  // Desktop-only Hero depth split (lanyard moves upward only so strap stays anchored to top)
  useEffect(() => {
    if (!containerRef.current) return;

    const mm = gsap.matchMedia();
    mm.add(
      '(min-width: 768px) and (prefers-reduced-motion: no-preference)',
      () => {
        gsap.fromTo(
          '.hero-content',
          { y: 0 },
          {
            y: 36,
            ease: 'none',
            scrollTrigger: {
              trigger: '#Home',
              start: 'top top',
              end: 'bottom top',
              scrub: true,
              invalidateOnRefresh: true,
            },
          }
        );

        gsap.fromTo(
          '.hero-lanyard-stage',
          { y: 0 },
          {
            y: -44,
            ease: 'none',
            scrollTrigger: {
              trigger: '#Home',
              start: 'top top',
              end: 'bottom top',
              scrub: true,
              invalidateOnRefresh: true,
            },
          }
        );
      },
      containerRef
    );

    return () => mm.revert();
  }, []);

  const handleOpenPortfolioTab = (tab: PortfolioTabKey) => {
    onChangeTab(tab);
    onNavigateSection('Portofolio');
  };

  return (
    <div ref={containerRef} className="home-page-container">
      <main>
        <HeroSection onNavigateSection={onNavigateSection} heroReady={heroReady} />
        <AboutSection onNavigateSection={onNavigateSection} />
        <ExperienceSection onOpenPortfolioTab={handleOpenPortfolioTab} />
        <SpotifySection />
        <PortfolioSection
          activeTab={activeTab}
          onChangeTab={onChangeTab}
          onOpenProject={onOpenProject}
        />
        <Suspense
          fallback={
            <section id="Contact" className="contact-root-section" aria-busy="true">
              <div className="section-inner" />
            </section>
          }
        >
          <ContactSection />
        </Suspense>
      </main>
      <Footer onNavigateSection={onNavigateSection} onScrollTop={onScrollTop} />
    </div>
  );
}

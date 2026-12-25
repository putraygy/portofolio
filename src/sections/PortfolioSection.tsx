import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ExternalLink, X, ZoomIn } from 'lucide-react';
import { TechIcon } from '../components/TechIcon';
import {
  certificates,
  projects,
  techMap,
  techStack,
  type TechIconKey,
} from '../data/portfolio';
import type { PortfolioTabKey } from './ExperienceSection';
import { useLanguage } from '../hooks/useLanguage';
import { useSoundFx } from '../hooks/useSoundFx';
import { triggerHaptic } from '../utils/haptics';
import { PROJECTS_EN } from '../utils/i18n';

gsap.registerPlugin(ScrollTrigger);

interface PortfolioSectionProps {
  activeTab: PortfolioTabKey;
  onChangeTab: (tab: PortfolioTabKey) => void;
  onOpenProject: (slug: string) => void;
}

interface LightboxData {
  title: string;
  subtitle: string;
  image: string;
}

export function PortfolioSection({
  activeTab,
  onChangeTab,
  onOpenProject,
}: PortfolioSectionProps) {
  const { lang, copy } = useLanguage();
  const { playTab, playClick, playHover } = useSoundFx();
  const [lightbox, setLightbox] = useState<LightboxData | null>(null);
  const [selectedTechKey, setSelectedTechKey] = useState<TechIconKey | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const prevTabRef = useRef<PortfolioTabKey>(activeTab);

  const tabs: { key: PortfolioTabKey; label: string }[] = [
    { key: 'projects', label: copy.portfolio.tabs.projects },
    { key: 'certificates', label: copy.portfolio.tabs.certificates },
    { key: 'tech', label: copy.portfolio.tabs.tech },
  ];

  useEffect(() => {
    if (prevTabRef.current === activeTab) return;
    prevTabRef.current = activeTab;
    if (activeTab !== 'tech') {
      setSelectedTechKey(null);
    }

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!prefersReduced && panelRef.current) {
      const items = panelRef.current.querySelectorAll(
        '.project-card, .media-card, .tech-tile, .portfolio-empty-state'
      );
      if (items.length > 0) {
        gsap.fromTo(
          items,
          { y: 18, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.42,
            stagger: 0.03,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            overwrite: 'auto',
          }
        );
      }
    }

    ScrollTrigger.refresh();
  }, [activeTab]);

  // Desktop-only inner-image parallax for project cards (uses CSS --media-parallax-y to avoid hover transform conflict)
  useEffect(() => {
    if (activeTab !== 'projects' || !panelRef.current) return;

    const mm = gsap.matchMedia();
    mm.add(
      '(min-width: 768px) and (prefers-reduced-motion: no-preference)',
      () => {
        const mediaEls = panelRef.current?.querySelectorAll('.project-card-media');
        mediaEls?.forEach((media) => {
          const img = media.querySelector('img');
          if (!img) return;
          gsap.fromTo(
            img,
            { '--media-parallax-y': '-3.5%' },
            {
              '--media-parallax-y': '3.5%',
              ease: 'none',
              scrollTrigger: {
                trigger: media,
                start: 'top bottom',
                end: 'bottom top',
                scrub: true,
                invalidateOnRefresh: true,
              },
            }
          );
        });
      },
      panelRef
    );

    return () => mm.revert();
  }, [activeTab]);

  const activeIndex = Math.max(
    0,
    tabs.findIndex((t) => t.key === activeTab)
  );
  const isSingleProject = projects.length === 1;
  const isTwoProjects = projects.length === 2;
  const selectedTech = selectedTechKey ? techMap[selectedTechKey] : null;

  return (
    <section id="Portofolio" className="portfolio-root-section">
      <div className="section-inner">
        <div className="portfolio-header-row">
          <h2 className="section-display-title">{copy.portfolio.heading}</h2>

          {/* Sliding 3-Tab Bar */}
          <div className="portfolio-tab-bar" role="tablist" aria-label={copy.portfolio.tablistAria}>
            <span
              className="portfolio-tab-indicator"
              aria-hidden="true"
              style={{ transform: `translateX(${activeIndex * 100}%)` }}
            />
            {tabs.map((tab) => {
              const selected = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className={`portfolio-tab-btn ${selected ? 'is-active' : ''}`}
                  onMouseEnter={playHover}
                  onClick={() => {
                    playTab();
                    onChangeTab(tab.key);
                  }}
                >
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab Panels */}
        <div ref={panelRef}>
          {activeTab === 'projects' && (
            <div
              className={`portfolio-panel-root projects-grid${isSingleProject ? ' projects-grid--single' : isTwoProjects ? ' projects-grid--two' : ''}`}
            >
              {projects.map((proj) => {
                const tr = lang === 'en' ? PROJECTS_EN[proj.slug] : undefined;
                const category = tr?.category ?? proj.category;
                const shortSummary = tr?.shortSummary ?? proj.shortSummary;

                return (
                  <article
                    key={proj.slug}
                    className={`project-card border-glow-card${isSingleProject ? ' project-card--featured' : ''}`}
                  >
                    <div className="project-card-media skeleton-image">
                      <img src={proj.image} alt={proj.title} loading="lazy" />
                      <span className="project-card-category">{category}</span>
                    </div>
                    <div className="project-card-body">
                      <h3 className="project-card-title">{proj.title}</h3>
                      <p className="project-card-summary">{shortSummary}</p>
                      <div className="project-card-tech" aria-label={copy.portfolio.techListAria}>
                        {proj.techStack.map((key) => {
                          const tech = techMap[key];
                          return (
                            <span key={key} className="project-card-tech-chip">
                              <TechIcon name={key} color={tech.color} size={16} />
                              <span>{tech.name}</span>
                            </span>
                          );
                        })}
                      </div>
                      <div className="project-card-footer">
                        <span className="project-card-year">{proj.year}</span>
                        <div className="project-card-actions">
                          {!proj.isPrivate && Boolean(proj.liveUrl) && proj.liveUrl !== '#' && (
                            <a
                              href={proj.liveUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="project-card-live-link"
                              onMouseEnter={playHover}
                              onClick={playClick}
                            >
                              <span>{copy.portfolio.visitSite}</span>
                              <ExternalLink size={16} aria-hidden="true" />
                            </a>
                          )}
                          <button
                            type="button"
                            className="project-card-details-btn"
                            onMouseEnter={playHover}
                            onClick={() => {
                              playClick();
                              onOpenProject(proj.slug);
                            }}
                          >
                            {copy.portfolio.viewProject}
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {activeTab === 'certificates' &&
            (certificates.length === 0 ? (
              <div className="portfolio-panel-root portfolio-empty-state" role="status">
                <p className="portfolio-empty-text">{copy.portfolio.emptyCertificates}</p>
              </div>
            ) : (
              <div className="portfolio-panel-root media-card-grid">
                {certificates.map((cert) => {
                  const subtitle = [cert.issuer, cert.year, cert.credentialId]
                    .filter(Boolean)
                    .join(' • ');
                  const cardSub = [cert.issuer, cert.year].filter(Boolean).join(' • ');
                  return (
                    <button
                      key={cert.id}
                      type="button"
                      className="media-card"
                      onMouseEnter={playHover}
                      onClick={() => {
                        playClick();
                        setLightbox({
                          title: cert.title,
                          subtitle,
                          image: cert.image,
                        });
                      }}
                    >
                      <div className="media-card-img-wrap skeleton-image">
                        <img src={cert.image} alt={cert.title} loading="lazy" />
                        <span className="media-card-zoom-hint" aria-hidden="true">
                          <ZoomIn size={24} />
                        </span>
                      </div>
                      <div className="media-card-meta">
                        <h3 className="media-card-title">{cert.title}</h3>
                        <p className="media-card-sub">{cardSub}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}

          {activeTab === 'tech' && (
            <div className="portfolio-panel-root tech-panel-stack">
              {selectedTech && (
                <div className="tech-detail-panel" role="region" aria-label={selectedTech.name}>
                  <div className="tech-detail-head">
                    <div className="tech-detail-identity">
                      <span className="tech-tile-icon">
                        <TechIcon name={selectedTech.key} color={selectedTech.color} size={24} />
                      </span>
                      <div>
                        <h3 className="tech-detail-name">{selectedTech.name}</h3>
                        <div className="tech-tile-cat">{selectedTech.category}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="tech-detail-close"
                      aria-label={copy.portfolio.closeTechDetailAria}
                      onClick={() => {
                        playClick();
                        setSelectedTechKey(null);
                      }}
                    >
                      <X size={16} />
                    </button>
                  </div>
                  <p className="tech-detail-desc">
                    {lang === 'en' ? selectedTech.usageEn : selectedTech.usageId}
                  </p>
                </div>
              )}

              <div className="tech-grid">
                {techStack.map((item) => {
                  const isSelected = selectedTechKey === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      className={`tech-tile border-glow-card${isSelected ? ' is-selected' : ''}`}
                      aria-expanded={isSelected}
                      onMouseEnter={playHover}
                      onClick={() => {
                        playClick();
                        triggerHaptic(8);
                        setSelectedTechKey((prev) => (prev === item.key ? null : item.key));
                      }}
                    >
                      <div className="tech-tile-icon">
                        <TechIcon name={item.key} color={item.color} size={30} />
                      </div>
                      <div className="tech-tile-meta">
                        <div className="tech-tile-name">{item.name}</div>
                        <div className="tech-tile-cat">{item.category}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Lightbox Preview Modal */}
      {lightbox && (
        <div
          className="lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.title}
          onClick={() => setLightbox(null)}
        >
          <div className="lightbox-dialog" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="lightbox-close"
              aria-label={copy.portfolio.closeLightboxAria}
              onClick={() => {
                playClick();
                setLightbox(null);
              }}
            >
              <X size={18} />
            </button>
            <img src={lightbox.image} alt={lightbox.title} className="lightbox-img" />
            <div className="lightbox-caption">
              <h3>{lightbox.title}</h3>
              <p>{lightbox.subtitle}</p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ArrowLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { TechIcon } from '../components/TechIcon';
import { projects, techMap } from '../data/portfolio';
import { useLanguage } from '../hooks/useLanguage';
import { useSoundFx } from '../hooks/useSoundFx';
import { PROJECTS_EN } from '../utils/i18n';

interface ProjectDetailPageProps {
  slug: string;
  onBack: () => void;
}

export function ProjectDetailPage({ slug, onBack }: ProjectDetailPageProps) {
  const { lang, copy } = useLanguage();
  const { playClick, playHover } = useSoundFx();
  const containerRef = useRef<HTMLElement | null>(null);
  const project = projects.find((p) => p.slug === slug);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [slug]);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !containerRef.current || !project) return;

    const ctx = gsap.context(() => {
      gsap.from('.detail-breadcrumb, .detail-info > *, .detail-preview-card', {
        y: 22,
        opacity: 0,
        duration: 0.52,
        stagger: 0.05,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }, containerRef);

    return () => ctx.revert();
  }, [slug, project]);

  if (!project) {
    return (
      <main className="detail-page-root">
        <div className="section-inner">
          <button
            type="button"
            className="detail-back-btn"
            onClick={() => {
              playClick();
              onBack();
            }}
          >
            <ArrowLeft size={16} />
            {copy.detail.backBtn}
          </button>
          <div className="section-header-center" style={{ marginTop: '64px' }}>
            <h1 className="section-display-title">{copy.detail.notFoundTitle}</h1>
            <p className="section-subtitle">{copy.detail.notFoundDesc}</p>
          </div>
        </div>
      </main>
    );
  }

  const tr = lang === 'en' ? PROJECTS_EN[project.slug] : undefined;
  const category = tr?.category ?? project.category;
  const fullDescription = tr?.fullDescription ?? project.fullDescription;
  const features = tr?.features ?? project.features;

  return (
    <main ref={containerRef} className="detail-page-root">
      <div className="section-inner">
        <nav className="detail-breadcrumb" aria-label="Breadcrumb">
          <button
            type="button"
            className="detail-back-btn"
            onMouseEnter={playHover}
            onClick={() => {
              playClick();
              onBack();
            }}
          >
            <ArrowLeft size={16} />
            {copy.detail.backBtn}
          </button>
          <div className="detail-crumb-trail">
            <span>{copy.portfolio.tabs.projects}</span>
            <ChevronRight size={15} />
            <span className="detail-crumb-current">{project.title}</span>
          </div>
        </nav>

        <div className="detail-grid">
          <div className="detail-info">
            <div className="detail-badges">
              <span className="detail-badge">{category}</span>
              {project.isPrivate && (
                <span className="detail-badge detail-badge--private">
                  {copy.detail.privateBadge}
                </span>
              )}
              <span className="detail-badge">{project.year}</span>
            </div>

            <h1 className="detail-title">{project.title}</h1>

            <p className="detail-description">{fullDescription}</p>

            <div>
              <h2 className="detail-subhead">{copy.detail.featuresHeading}</h2>
              <ul className="detail-feature-list">
                {features.map((feat) => (
                  <li key={feat} className="detail-feature-item">
                    <span className="detail-feature-dot" aria-hidden="true" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h2 className="detail-subhead">{copy.detail.techHeading}</h2>
              <div className="detail-tech-chips">
                {project.techStack.map((key) => {
                  const tech = techMap[key];
                  return (
                    <span key={key} className="detail-tech-chip border-glow-card">
                      <TechIcon name={key} color={tech.color} size={17} />
                      <span>{tech.name}</span>
                    </span>
                  );
                })}
              </div>
            </div>

            {!project.isPrivate && (
              <div className="detail-actions">
                <a
                  href={project.liveUrl}
                  target={project.liveUrl === '#' ? undefined : '_blank'}
                  rel={project.liveUrl === '#' ? undefined : 'noreferrer'}
                  aria-disabled={project.liveUrl === '#' ? true : undefined}
                  className={`btn-primary${project.liveUrl === '#' ? ' is-placeholder' : ''}`}
                  onMouseEnter={playHover}
                  onClick={project.liveUrl === '#' ? (e) => e.preventDefault() : undefined}
                >
                  {project.liveUrl === '#' ? copy.detail.liveDemoSoon : copy.detail.liveDemo}
                  {project.liveUrl !== '#' && <ExternalLink size={16} />}
                </a>
                <a
                  href={project.repoUrl}
                  target={project.repoUrl === '#' ? undefined : '_blank'}
                  rel={project.repoUrl === '#' ? undefined : 'noreferrer'}
                  aria-disabled={project.repoUrl === '#' ? true : undefined}
                  className={`btn-secondary${project.repoUrl === '#' ? ' is-placeholder' : ''}`}
                  onMouseEnter={playHover}
                  onClick={project.repoUrl === '#' ? (e) => e.preventDefault() : undefined}
                >
                  {project.repoUrl === '#' ? copy.detail.sourceCodeSoon : copy.detail.sourceCode}
                  {project.repoUrl !== '#' && <ExternalLink size={16} />}
                </a>
              </div>
            )}
          </div>

          <div className="detail-preview-card skeleton-image">
            <img src={project.image} alt={project.title} />
          </div>
        </div>
      </div>
    </main>
  );
}

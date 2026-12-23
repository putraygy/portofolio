import { GlassFolder } from '../components/GlassFolder';
import { educationList, experienceList, type TimelineEntry } from '../data/experience';
import { certificates, projects } from '../data/portfolio';
import { useLanguage } from '../hooks/useLanguage';
import { EDUCATION_EN, EXPERIENCE_EN, type Lang } from '../utils/i18n';

export type PortfolioTabKey = 'projects' | 'certificates' | 'tech';

interface ExperienceSectionProps {
  onOpenPortfolioTab: (tab: PortfolioTabKey) => void;
}

function renderEntry(item: TimelineEntry, lang: Lang, kind: 'edu' | 'exp') {
  const tr = lang === 'en' ? (kind === 'edu' ? EDUCATION_EN[item.id] : EXPERIENCE_EN[item.id]) : undefined;
  const role = tr?.role ?? item.role;
  const period = tr?.period ?? item.period;
  const description =
    lang === 'en' && kind === 'exp' ? EXPERIENCE_EN[item.id]?.description ?? item.description : item.description;

  return (
    <article key={item.id} className="exp-row border-glow-card">
      <div className={`exp-row-logo exp-row-logo--${item.logoSurface}`}>
        <img
          src={item.logo}
          alt={`Logo ${item.institution}`}
          loading="lazy"
          decoding="async"
        />
      </div>
      <div className="exp-row-body">
        <div className="exp-row-top">
          <h3 className="exp-row-name">{item.institution}</h3>
          <span className="exp-row-period">{period}</span>
        </div>
        <div className="exp-row-role">{role}</div>
        {description ? <p className="exp-row-desc">{description}</p> : null}
      </div>
    </article>
  );
}

export function ExperienceSection({ onOpenPortfolioTab }: ExperienceSectionProps) {
  const { lang, copy } = useLanguage();

  return (
    <section className="experience-section" aria-label={copy.experience.sectionAria}>
      <div className="section-inner">
        <div className="experience-columns">
          {/* Education */}
          <div className="exp-col">
            <h2 className="exp-col-title">{copy.experience.educationTitle}</h2>

            <div className="exp-list">{educationList.map((e) => renderEntry(e, lang, 'edu'))}</div>
          </div>

          {/* Experience */}
          <div className="exp-col">
            <h2 className="exp-col-title">{copy.experience.experienceTitle}</h2>

            <div className="exp-list">{experienceList.map((e) => renderEntry(e, lang, 'exp'))}</div>
          </div>
        </div>

        {/* 2 Interactive Archive Folders */}
        <div className="experience-stats">
          <GlassFolder
            label={copy.experience.projectsFolder}
            count={projects.length}
            previews={projects.map((p) => p.image)}
            onOpen={() => onOpenPortfolioTab('projects')}
          />
          <GlassFolder
            label={copy.experience.certificatesFolder}
            count={certificates.length}
            previews={certificates.map((c) => c.image)}
            onOpen={() => onOpenPortfolioTab('certificates')}
          />
        </div>
      </div>
    </section>
  );
}

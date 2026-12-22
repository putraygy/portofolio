import { GlassFolder } from '../components/GlassFolder';
import { educationList, experienceList, type TimelineEntry } from '../data/experience';
import { achievements, certificates, projects } from '../data/portfolio';

export type PortfolioTabKey = 'projects' | 'certificates' | 'achievements' | 'tech';

interface ExperienceSectionProps {
  onOpenPortfolioTab: (tab: PortfolioTabKey) => void;
}

function renderEntry(item: TimelineEntry) {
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
          <span className="exp-row-period">{item.period}</span>
        </div>
        <div className="exp-row-role">{item.role}</div>
        {item.description ? <p className="exp-row-desc">{item.description}</p> : null}
      </div>
    </article>
  );
}

export function ExperienceSection({ onOpenPortfolioTab }: ExperienceSectionProps) {
  return (
    <section className="experience-section" aria-label="Pendidikan, Pengalaman, dan Arsip">
      <div className="section-inner">
        <div className="experience-columns">
          {/* Education */}
          <div className="exp-col">
            <h2 className="exp-col-title">Education</h2>

            <div className="exp-list">{educationList.map(renderEntry)}</div>
          </div>

          {/* Experience */}
          <div className="exp-col">
            <h2 className="exp-col-title">Experience</h2>

            <div className="exp-list">{experienceList.map(renderEntry)}</div>
          </div>
        </div>

        {/* 3 Interactive Archive Folders */}
        <div className="experience-stats">
          <GlassFolder
            label="Projects"
            count={projects.length}
            previews={projects.map((p) => p.image)}
            onOpen={() => onOpenPortfolioTab('projects')}
          />
          <GlassFolder
            label="Certificates"
            count={certificates.length}
            previews={certificates.map((c) => c.image)}
            onOpen={() => onOpenPortfolioTab('certificates')}
          />
          <GlassFolder
            label="Awards"
            count={achievements.length}
            previews={achievements.map((a) => a.image)}
            onOpen={() => onOpenPortfolioTab('achievements')}
          />
        </div>
      </div>
    </section>
  );
}

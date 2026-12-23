import type { Experience as Timeline, Milestone } from '@/lib/server/experience';
import { Icon } from '@/components/ui/icons';

export function CompanyMark({ company, logo }: Pick<Milestone, 'company' | 'logo'>) {
  const initials = company.trim().split(/\s+/).slice(0, 2).map(part => Array.from(part)[0]).join('').toUpperCase();
  return (
    <span className="company-mark" aria-hidden="true">
      {logo ? <img {...logo} loading="lazy" alt="" /> : initials || '•'}
    </span>
  );
}

export function Experience({ config }: { config: Pick<Timeline, 'heading' | 'intro' | 'entries' | 'showResume'> }) {
  const { heading, intro, entries, showResume } = config;
  return (
    <section className="wrap section experience" id="experience" aria-labelledby="experience-heading">
      <div className="experience-intro">
        <h2 id="experience-heading">{heading}{!/[.!?…]$/.test(heading) && <span>.</span>}</h2>
        {intro && <p>{intro}</p>}
        {showResume && <a href="/api/resume" download className="button primary"><Icon name="download" />Download résumé</a>}
      </div>
      {!!entries.length && <ol className="timeline">
        {entries.map((entry, index) => (
          <li key={entry.id}>
            <CompanyMark {...entry} />
            {index < entries.length - 1 && <span aria-hidden="true" className="timeline-line" />}
            <div className="timeline-details">
              <div className="timeline-head">
                <h3>{entry.company}</h3>
                {entry.period && <span>{entry.period}</span>}
              </div>
              <p className="position">{entry.position}</p>
              <ul>{entry.achievements.map((achievement, index) => <li key={index}>{achievement}</li>)}</ul>
            </div>
          </li>
        ))}
      </ol>}
    </section>
  );
}

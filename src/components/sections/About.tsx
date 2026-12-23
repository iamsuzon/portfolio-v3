import { LocalTime } from '@/components/sections/LocalTime';
import { Icon } from '@/components/ui/icons';
import type { AboutConfig } from '@/lib/server/about';

export function About({ config }: { config: AboutConfig }) {
  const { portrait, alt, location, timeZone, heading, bio, tools, toolsHeading, linkedinUrl, linkedinLabel } = config;
  return (
    <section id="about" className="wrap section about">
      <figure>
        <img {...portrait} alt={alt} loading="lazy" />
        {(location || timeZone) && (
          <figcaption>
            {location && <><Icon name="pin" />{location}</>}
            {timeZone && <LocalTime timeZone={timeZone} />}
          </figcaption>
        )}
      </figure>
      <div>
        <h2>{heading}{!/[.!?…]$/.test(heading) && <span>.</span>}</h2>
        {bio.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
        {tools.length > 0 && <>
          <h3>{toolsHeading}</h3>
          <div className="tags">{tools.map(tool => <span key={tool}>{tool}</span>)}</div>
        </>}
        {linkedinUrl && (
          <a className="text-link" href={linkedinUrl} target="_blank" rel="noopener">
            <b aria-hidden="true">in</b> {linkedinLabel}
          </a>
        )}
      </div>
    </section>
  );
}

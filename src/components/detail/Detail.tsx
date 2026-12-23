import { Artwork } from '@/components/gallery/Artwork';
import { LightboxProvider, LightboxTrigger } from '@/components/lightbox/Lightbox';
import { TransitionLink } from '@/components/navigation/TransitionLink';
import type { WorkItem } from '@/data/portfolio';

export function Detail({ item, next, previous }: { item: WorkItem; next?: WorkItem; previous?: WorkItem }) {
  const concept = item.collection === 'concept';
  return (
    <LightboxProvider key={item.slug} item={item}>
      <main id="main" className="wrap detail" data-project={item.slug} data-previous={previous?.slug}>
        <section className="detail-hero">
          <div>
            <p className="kind">{concept ? `Concept · ${item.kind}` : item.kind}</p>
            <h1>{item.name}<span>.</span></h1>
            <p className="deck">{item.deck}</p>
            {item.tags.length > 0 && <div className="tags">{item.tags.map(tag => <span key={tag}>{tag}</span>)}</div>}
            <div className="row">
              {item.visit && <a href={item.visit.href} target="_blank" rel="noopener" className="button primary">{item.visit.label}</a>}
              {item.screens.length > 0 && <a className={concept ? 'button primary' : 'button'} href="#screens">{concept ? 'View designs' : 'View screens'}</a>}
            </div>
          </div>
          <div className="detail-cover"><Artwork cover={item.cover} eager /><LightboxTrigger index={0} /></div>
        </section>
        {item.story.length > 0 && <section className="story">
          <h2>{concept ? 'Design story' : 'Project story'}<span>.</span></h2>
          <div>
            {item.story.map(({ heading, body }, index) => [
              <h3 key={index + "-heading"}>{heading}</h3>,
              <p key={index + "-body"}>{body}</p>,
            ])}
          </div>
        </section>}
        {item.screens.length > 0 && <section id="screens" className="screens">
          <h2>{concept ? 'Design explorations' : 'Product screens'}<span>.</span></h2>
          <div>
            {item.screens.map((screen, index) => (
              <figure key={screen.src}>
                <LightboxTrigger index={index + 1} />
                <figcaption>{screen.caption}</figcaption>
              </figure>
            ))}
          </div>
        </section>}
        <div className="more-work">
          {next ? <TransitionLink rel="next" href={`/work/${next.slug}`}><span>{concept ? 'Next concept' : 'Next project'}</span>{next.name}</TransitionLink> : <TransitionLink href="/work">All work</TransitionLink>}
          <TransitionLink className="button primary" href="/#contact">Discuss a project</TransitionLink>
        </div>
      </main>
    </LightboxProvider>
  );
}

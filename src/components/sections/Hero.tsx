import { Computer } from '@/components/sections/Computer';
import { Icon } from '@/components/ui/icons';

export function Hero() {
  return (
    <section className="wrap hero" aria-labelledby="intro">
      <div className="intro">
        <span className="availability">Available for work</span>
        <h1 id="intro">Hi, I’m Suzon.<br /><span>Full-stack<br />developer.</span></h1>
        <p>I build e-commerce platforms and SaaS products, and lead the teams that bring them to life.</p>
        <div className="row actions">
          <a className="button primary" href="#contact"><Icon name="chat" />Start a project</a>
          <a className="button" href="#work"><Icon name="grid" />View work</a>
        </div>
      </div>
      <Computer />
    </section>
  );
}

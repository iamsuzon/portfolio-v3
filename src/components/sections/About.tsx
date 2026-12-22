import { LocalTime } from '@/components/sections/LocalTime';
import { Icon } from '@/components/ui/icons';
import { linkedinUrl } from '@/data/site';

export function About() {
  return (
    <section id="about" className="wrap section about">
     <figure><img src="/assets/suzon.webp" alt="Mazharul Islam Suzon" width="800" height="1000" loading="lazy" /><figcaption><Icon name="pin" />Dhaka, Bangladesh <LocalTime /></figcaption></figure>
     <div>
      <h2>Behind the code<span>.</span></h2>
      <p>I’m Mazharul Islam Suzon, a full-stack developer based in Dhaka. I lead the team behind Matjar, an e-commerce platform for merchants across the UAE.</p>
      <p>I’ve grown a development team from three to eight people while continuing to write production code. That means I can help you plan a release and work through the details with your engineers.</p>
      <h3>Tools I work with</h3>
      <div className="tags"><span>TypeScript</span><span>React</span><span>Next.js</span><span>Vue.js</span><span>Laravel</span><span>Node.js</span><span>PostgreSQL</span><span>Flutter</span><span>AWS</span></div>
      <a className="text-link" href={linkedinUrl} target="_blank" rel="noopener"><b aria-hidden="true">in</b> View my LinkedIn</a>
     </div>
    </section>
  );
}

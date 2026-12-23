import type { Metadata } from 'next';
import { WorkBrowser } from '@/components/gallery/WorkBrowser';
import { About } from '@/components/sections/About';
import { Contact } from '@/components/sections/Contact';
import { Experience } from '@/components/sections/Experience';
import { Faq } from '@/components/sections/Faq';
import { Footer } from '@/components/sections/Footer';
import { SiteHeader } from '@/components/sections/Header';
import { Hero } from '@/components/sections/Hero';
import { Impact } from '@/components/sections/Counters';
import { Services } from '@/components/sections/Services';
import type { FormConfig } from '@/data/form-config-type';
import { publicAbout } from '@/lib/server/about';
import { publicExperience } from '@/lib/server/experience';
import { publishedWork } from '@/lib/server/work';
import { readEnv } from '@/lib/server/env';
import { formDefaults, publicFormConfig } from '@/lib/server/form-config';

// The contact form's settings are read on every request.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Mazharul Islam Suzon — Full-Stack Engineer & team lead',
  description: 'Work with Mazharul Islam Suzon, a Full-Stack Engineer and team lead in Dhaka. Explore live e-commerce, SaaS and mobile products, including Matjar, SyncToday and Nazmart.',
  alternates: { canonical: '/' },
};

async function contactConfig(): Promise<FormConfig> {
  try {
    return await publicFormConfig(readEnv());
  } catch {
    // A bad environment must not take the portfolio down.
    return { ...formDefaults, enabled: false };
  }
}

export default async function HomePage() {
  const [config, work, about, experience] = await Promise.all([contactConfig(), publishedWork(), publicAbout(), publicExperience()]);
  const projects = work.filter(item => item.collection === 'project' && item.featured);
  const featuredConcepts = work.filter(item => item.collection === 'concept' && item.featured);
  return (
    <>
      <SiteHeader page="home" showAbout={!!about} showExperience={!!experience} />
      <main id="main">
        <Hero />
        <Impact />
        <WorkBrowser page="home" projects={projects} concepts={featuredConcepts} />
        <Services />
        {about && <About config={about} />}
        {experience && <Experience config={experience} />}
        <Faq />
        <Contact config={config} />
      </main>
      <Footer logoHref="#top" />
    </>
  );
}

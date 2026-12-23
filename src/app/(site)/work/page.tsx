import type { Metadata } from 'next';
import { WorkBrowser } from '@/components/gallery/WorkBrowser';
import { TransitionLink } from '@/components/navigation/TransitionLink';
import { Footer } from '@/components/sections/Footer';
import { SiteHeader } from '@/components/sections/Header';
import { publicAbout } from '@/lib/server/about';
import { publishedWork } from '@/lib/server/work';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'All work — Mazharul Islam Suzon',
  description: 'Browse Mazharul Islam Suzon’s concept gallery and case studies for Matjar Online, SyncToday, Matjar POS and Nazmart.',
  alternates: { canonical: '/work' },
};

export default async function WorkPage() {
  const [work, about] = await Promise.all([publishedWork(), publicAbout()]);
  const projects = work.filter(item => item.collection === 'project');
  const concepts = work.filter(item => item.collection === 'concept');
  return (
    <>
      <SiteHeader page="archive" showAbout={!!about} />
      <main id="main" className="archive">
        <div className="wrap archive-head">
          <h1>All work<span>.</span></h1>
          <TransitionLink href="/#gallery" className="button">Back to portfolio</TransitionLink>
        </div>
        <WorkBrowser page="archive" projects={projects} concepts={concepts} />
      </main>
      <Footer />
    </>
  );
}

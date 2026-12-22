import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Detail } from '@/components/detail/Detail';
import { Footer } from '@/components/sections/Footer';
import { DetailHeader } from '@/components/sections/Header';
import { findWork, neighbors } from '@/data/portfolio';
import { workSlugs } from '@/data/slugs';

export const dynamicParams = false;

export function generateStaticParams() {
  return workSlugs.map(slug => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const item = findWork((await params).slug);
  if (!item) return {};
  return {
    title: `${item.name} — ${item.kind} — DevSuzon`,
    description: item.deck,
    alternates: { canonical: `/work/${item.slug}` },
    pagination: { previous: `/work/${neighbors(item.slug).previous.slug}` },
  };
}

export default async function WorkItemPage({ params }: { params: Promise<{ slug: string }> }) {
  const item = findWork((await params).slug);
  if (!item) notFound();
  return (
    <>
      <DetailHeader slug={item.slug} collection={item.collection} />
      <Detail item={item} />
      <Footer />
    </>
  );
}

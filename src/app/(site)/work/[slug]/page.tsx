import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Detail } from '@/components/detail/Detail';
import { Footer } from '@/components/sections/Footer';
import { DetailHeader } from '@/components/sections/Header';
import { publishedDetail } from '@/lib/server/work';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const detail = await publishedDetail((await params).slug);
  if (!detail) return {};
  const { item, previous } = detail;
  return {
    title: `${item.name} — ${item.kind} — DevSuzon`,
    description: item.deck,
    alternates: { canonical: `/work/${item.slug}` },
    pagination: previous ? { previous: `/work/${previous.slug}` } : undefined,
  };
}

export default async function WorkItemPage({ params }: { params: Promise<{ slug: string }> }) {
  const detail = await publishedDetail((await params).slug);
  if (!detail) notFound();
  const { item, next, previous } = detail;
  return (
    <>
      <DetailHeader slug={item.slug} collection={item.collection} />
      <Detail item={item} next={next} previous={previous} />
      <Footer />
    </>
  );
}

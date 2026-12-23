import { WorkAdmin, type WorkQuery } from '../WorkAdmin';

export const dynamic = 'force-dynamic';
export const metadata = { title: { absolute: 'Gallery — DevSuzon' } };

export default function Page({ searchParams }: { searchParams: Promise<WorkQuery> }) {
  return <WorkAdmin path="/admin/gallery" searchParams={searchParams} />;
}

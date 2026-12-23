import { WorkAdmin, type WorkQuery } from '../WorkAdmin';

export const dynamic = 'force-dynamic';
export const metadata = { title: { absolute: 'Projects — DevSuzon' } };

export default function Page({ searchParams }: { searchParams: Promise<WorkQuery> }) {
  return <WorkAdmin path="/admin/projects" searchParams={searchParams} />;
}

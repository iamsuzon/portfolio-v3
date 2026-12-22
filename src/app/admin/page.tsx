import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin/AdminShell';
import { InboxView } from '@/components/admin/InboxView';
import { ServiceUnavailable, SignInUnavailable } from '@/components/admin/Unavailable';
import { loadInbox } from '@/lib/server/admin-data';
import { requireOwner } from './session';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: { absolute: 'Inquiries — DevSuzon' } };

export default async function Page({ searchParams }: { searchParams: Promise<{ before?: string | string[] }> }) {
  const env = await requireOwner('/admin');
  if (!env) return <SignInUnavailable />;
  const cursor = Number((await searchParams).before);
  const data = await loadInbox(env, Number.isSafeInteger(cursor) && cursor > 0 ? cursor : null).catch(() => null);
  return <AdminShell path="/admin">{data ? <InboxView {...data} /> : <ServiceUnavailable />}</AdminShell>;
}

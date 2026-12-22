import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin/AdminShell';
import { FormSettingsView } from '@/components/admin/FormSettingsView';
import { ServiceUnavailable, SignInUnavailable } from '@/components/admin/Unavailable';
import { formConfig } from '@/lib/server/form-config';
import { requireOwner } from '../session';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: { absolute: 'Contact form — DevSuzon' } };

export default async function Page({ searchParams }: { searchParams: Promise<{ saved?: string | string[] }> }) {
  const env = await requireOwner('/admin/form');
  if (!env) return <SignInUnavailable />;
  const saved = (await searchParams).saved !== undefined;
  const config = await formConfig(env).catch(() => null);
  return (
    <AdminShell path="/admin/form">
      {config ? <FormSettingsView config={config} saved={saved} /> : <ServiceUnavailable />}
    </AdminShell>
  );
}

import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin/AdminShell';
import { GoogleView } from '@/components/admin/GoogleView';
import { ServiceUnavailable, SignInUnavailable } from '@/components/admin/Unavailable';
import type { AppEnv } from '@/lib/server/env';
import { appsScript, googleConfig, pairingKey } from '@/lib/server/google';
import { requireOwner } from '../session';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: { absolute: 'Google notifications — DevSuzon' } };

const settings = async (env: AppEnv) => {
  const [config, script, key] = await Promise.all([googleConfig(env), appsScript(env), pairingKey(env)]);
  return { config, script, pairingKey: key };
};

export default async function Page({ searchParams }: { searchParams: Promise<{ tested?: string | string[] }> }) {
  const env = await requireOwner('/admin/google');
  if (!env) return <SignInUnavailable />;
  if (!env.GMAIL_SIGNING_SECRET) return <AdminShell path="/admin/google"><p>The signing secret is missing.</p></AdminShell>;
  const tested = (await searchParams).tested !== undefined;
  const data = await settings(env).catch(() => null);
  return (
    <AdminShell path="/admin/google">
      {data ? <GoogleView email={env.INBOX_OWNER_EMAIL} {...data} tested={tested} disabled={env.delivery === 'disabled'} /> : <ServiceUnavailable />}
    </AdminShell>
  );
}

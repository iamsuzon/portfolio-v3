import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { LoginView } from '@/components/admin/LoginView';
import { SignInUnavailable } from '@/components/admin/Unavailable';
import { safeSection } from '@/lib/server/auth';
import { ownerSession } from '../session';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: { absolute: 'Admin sign in — DevSuzon' } };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const session = await ownerSession();
  if (!session) return <SignInUnavailable />;
  const next = safeSection((await searchParams).next);
  if (session.signedIn) redirect(next);
  return <LoginView next={next} />;
}

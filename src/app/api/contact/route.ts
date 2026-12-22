import { after } from 'next/server';
import { handleContact } from '@/lib/server/contact';
import { readEnv, type AppEnv } from '@/lib/server/env';

export const maxDuration = 60;

export async function POST(request: Request) {
  let env: AppEnv;
  try {
    env = readEnv();
  } catch {
    console.error('The server settings were rejected.');
    // Empty settings reach no service, so the handler answers with its usual 503.
    env = readEnv({});
  }
  return handleContact(request, env, job => after(job));
}

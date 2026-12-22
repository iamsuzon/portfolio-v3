import 'server-only';
import { database } from './database';
import type { AppEnv } from './env';
import { formConfig } from './form-config';
import { googleConfig } from './google';

export interface InboxRow {
  id: number; name: string; email: string; topic: string; message: string;
  received_at: number; notification: string | null;
}
export interface InboxData {
  rows: InboxRow[]; count: number; older: number | null; before: number | null;
  formEnabled: boolean; gmailOn: boolean;
}

export async function loadInbox(env: AppEnv, before: number | null): Promise<InboxData> {
  const [{ results, count }, form, google] = await Promise.all([
    database<{ results: InboxRow[]; count: number }>(env, 'list', { before }),
    formConfig(env),
    googleConfig(env),
  ]);
  return {
    rows: results.slice(0, 20),
    count,
    older: results.length > 20 ? results[19]!.id : null,
    before,
    formEnabled: form.enabled,
    gmailOn: !!(google?.deployment && !google.paused),
  };
}

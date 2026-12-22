import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { AdminShell } from '@/components/admin/AdminShell';
import { FormSettingsView } from '@/components/admin/FormSettingsView';
import { GoogleView } from '@/components/admin/GoogleView';
import { InboxView } from '@/components/admin/InboxView';
import { LoginView } from '@/components/admin/LoginView';
import { formDefaults } from '@/lib/server/form-config';

const row = { id: 9, name: 'Sam <strong>Test</strong>', email: 'sam+hello@example.com', topic: 'Technical leadership',
  message: 'Hi\n<script>alert(1)</script>', received_at: 1780000000, notification: null as string | null };
const inbox = { rows: [row], count: 1, older: null, before: null, formEnabled: true, gmailOn: false };

test('the inbox escapes content and shows Dhaka time, delivery state and paging', () => {
  const html = renderToStaticMarkup(<InboxView {...inbox} />);
  expect(html).not.toContain('<script>');
  expect(html).toContain('Sam &lt;strong&gt;Test&lt;/strong&gt;');
  expect(html).toContain('mailto:sam%2Bhello@example.com?subject=Re%3A%20Technical%20leadership');
  expect(html).toContain('29 May 2026, 02:26 · Dhaka');
  expect(html).toMatch(/Gmail<strong>Off/);
  expect(html).not.toContain('Older messages');
  expect(renderToStaticMarkup(<InboxView {...inbox} rows={[{ ...row, notification: 'accepted' }]} />)).toContain('Google accepted the email.');
  expect(renderToStaticMarkup(<InboxView {...inbox} rows={[{ ...row, notification: 'unconfirmed' }]} />)).toContain('Email delivery unconfirmed. Your message is saved here.');
  const paged = renderToStaticMarkup(<InboxView {...inbox} older={7} before={30} />);
  expect(paged).toContain('href="/admin?before=7"');
  expect(paged).toContain('Latest messages');
  expect(renderToStaticMarkup(<InboxView {...inbox} rows={[]} count={0} />)).toContain('No messages yet.');
});

test('sign in keeps the original form contract and offers no enrollment', () => {
  const html = renderToStaticMarkup(<LoginView next="/admin/form" />);
  expect(html).toMatch(/action="\/admin\/login"[^>]*method="post"|method="post"[^>]*action="\/admin\/login"/);
  expect(html).toContain('autoComplete="username"');
  expect(html).toContain('autoComplete="current-password"');
  expect(html).toMatch(/name="next" value="\/admin\/form"/);
  expect(html).not.toMatch(/new-password|Create password|readonly/i);
});

test('settings views render saved values as text', () => {
  const html = renderToStaticMarkup(<FormSettingsView config={{ ...formDefaults, title: 'A <b>title</b>', topics: ['One', 'Two'] }} saved />);
  expect(html).toContain('value="A &lt;b&gt;title&lt;/b&gt;"');
  expect(html).toContain('One\nTwo');
  expect(html).toContain('Your changes are live.');
  const google = (config: object | null, tested = false) =>
    renderToStaticMarkup(<GoogleView email="owner@example.com" script="function doPost() {}" pairingKey="derived" config={config as never} tested={tested} />);
  expect(google(null)).toContain('Connect Gmail');
  expect(google({ owner: 'x', deployment: 'y' }, true)).toMatch(/Notifications on[\s\S]*|Google accepted your test email/);
  expect(google({ owner: 'x', deployment: 'y', paused: true })).toContain('Notifications paused');
});

test('the shell marks the current section and signs out with a POST', () => {
  const html = renderToStaticMarkup(<AdminShell path="/admin/form">content</AdminShell>);
  expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  expect(html).toContain('action="/admin/logout"');
  // Inline styles would be blocked by the admin content security policy.
  expect(html).not.toContain('style=');
});

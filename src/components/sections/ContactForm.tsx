'use client';

import { type FormEvent, type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Icon } from '@/components/ui/icons';
import type { FormConfig } from '@/data/form-config-type';
import { useCopyStatus } from '@/hooks/use-copy-status';

const names = ['name', 'email', 'topic', 'message'] as const;
type Draft = Record<(typeof names)[number], string>;
const emptyDraft = (): Draft => ({ name: '', email: '', topic: '', message: '' });

// Kept outside the component so a half-written message survives visiting another page.
// Only event handlers and browser effects write here, so the server's copy stays empty.
const store = { draft: emptyDraft(), lastBody: '', requestId: '' };
const note = 'I’ll use your email to reply to your inquiry.';

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
const field = (form: HTMLFormElement, name: string) => form.elements.namedItem(name) as Field;

function readDraft(form: HTMLFormElement): Draft {
  const draft = emptyDraft();
  for (const name of names) draft[name] = field(form, name).value;
  return draft;
}

function checkText(input: Field) {
  if (input.name === 'name' || input.name === 'message') {
    input.setCustomValidity(input.value.trim() || !input.value ? '' : 'Please enter some text.');
  }
}

export function ContactForm({ config }: { config: FormConfig }): ReactNode {
  const ref = useRef<HTMLFormElement>(null);
  const busy = useRef(false);
  const [saved] = useState(() => ({ ...store.draft }));
  const [status, copy, setStatus] = useCopyStatus(note);
  const [error, setError] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  useLayoutEffect(() => {
    const form = ref.current!;
    for (const name of names) checkText(field(form, name));
    // Keeps anything typed before the page became interactive.
    return () => { store.draft = readDraft(form); };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    for (const name of names) checkText(field(form, name));
    if (!config.enabled || sent || busy.current || !form.reportValidity()) return;
    const details = Object.fromEntries(new FormData(form)) as Record<string, string>;
    // A timed-out request may have reached the inbox. Reuse its ID for an unchanged retry.
    const body = JSON.stringify(details);
    if (body !== store.lastBody) {
      store.requestId = crypto.randomUUID();
      store.lastBody = body;
    }
    busy.current = true;
    setSending(true);
    setError(false);
    setStatus('Sending your message…');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(form.action, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...details, requestId: store.requestId }), signal: controller.signal,
      });
      const result = await response.json();
      if (!response.ok || result.ok !== true) {
        setStatus(result.message || 'Please check your details and try again.');
        setError(true);
        return;
      }
      if (store.lastBody === body) store.lastBody = '';
      // Text typed since this message was sent stays.
      if (names.every(name => (store.draft[name] || '') === (details[name] ?? ''))) store.draft = emptyDraft();
      if (!form.isConnected) return;
      // Clear by hand: a reset would bring back the draft this form started with.
      for (const name of names) {
        const input = field(form, name);
        if (input instanceof HTMLSelectElement) input.selectedIndex = 0;
        else input.value = input.defaultValue = '';
      }
      store.draft = emptyDraft();
      flushSync(() => setSent(true));
      form.querySelector<HTMLElement>('#brief-success h3')?.focus();
    } catch {
      setStatus('Couldn’t confirm delivery. Your text is still here. Check your connection and try again.');
      setError(true);
    } finally {
      clearTimeout(timeout);
      busy.current = false;
      setSending(false);
    }
  }

  function another() {
    flushSync(() => {
      setSent(false);
      setError(false);
      setStatus(note);
    });
    if (ref.current) field(ref.current, 'name').focus();
  }

  function copyBrief() {
    const form = ref.current!;
    if (!form.reportValidity()) return;
    const draft = readDraft(form);
    const name = draft.name.trim();
    void copy('Hi Suzon,\n\nI’m ' + name + '. I’m interested in ' + draft.topic.toLowerCase() + '.\n\n' +
      draft.message.trim() + '\n\nThanks,\n' + name, 'Brief copied.');
  }

  return (
    <form ref={ref} id="brief" method="post" action="/api/contact" className={sent ? 'sent' : undefined}
      onSubmit={submit}
      onInput={event => {
        checkText(event.target as Field);
        store.draft = readDraft(event.currentTarget);
      }}>
      {!config.enabled && <div><h3>Inquiries paused</h3><p>Please contact me by email or WhatsApp.</p></div>}
      <fieldset id="brief-fields" hidden={!config.enabled} disabled={!config.enabled || sending || sent} aria-busy={sending || undefined}>
        <h3>{config.title}</h3>
        <label htmlFor="name">Your name</label>
        <input required id="name" name="name" autoComplete="name" maxLength={80} placeholder="Name" defaultValue={saved.name} />
        <label htmlFor="reply-email">Your email</label>
        <input required type="email" id="reply-email" name="email" autoComplete="email" maxLength={254} pattern=".+@.+[.].+" placeholder="you@example.com" defaultValue={saved.email} />
        <label htmlFor="topic">What do you need?</label>
        <select id="topic" name="topic" defaultValue={saved.topic || undefined}>
          {config.topics.map(topic => <option key={topic}>{topic}</option>)}
        </select>
        <label htmlFor="message">Project details</label>
        <textarea required id="message" name="message" rows={4} maxLength={config.limit} placeholder={config.placeholder} defaultValue={saved.message} />
        <div className="row">
          <button id="send-brief" className="button primary" type="submit"><Icon name="mail" /><span>{sending ? 'Sending…' : config.label}</span></button>
          <button type="button" id="copy-brief" onClick={copyBrief}>Copy brief</button>
        </div>
        <small role="status" id="form-status" className={error ? 'error' : undefined}>{status}</small>
      </fieldset>
      <div id="brief-success" hidden={!sent}>
        <svg className="sent-check" aria-hidden="true" viewBox="0 0 64 64"><circle cx="32" cy="32" r="31" /><path d="M18 32l10 10 19-21" pathLength={1} /></svg>
        <h3 tabIndex={-1} aria-describedby="sent-note">Message sent<span>.</span></h3>
        <p id="sent-note">{config.confirmation}</p>
        <button className="button" id="another-brief" type="button" onClick={another}>Send another message</button>
      </div>
    </form>
  );
}

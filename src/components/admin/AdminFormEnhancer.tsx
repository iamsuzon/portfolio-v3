'use client';

// A plain form that, once hydrated, submits in place so a failure keeps what was typed.
import { createContext, useContext, useEffect, useRef, useState, type ComponentProps, type FormEvent } from 'react';

const ErrorContext = createContext('');
const unreachable = 'Couldn’t reach the service. Please try again.';

export function AdminFormEnhancer({ children, ...props }: Omit<ComponentProps<'form'>, 'method' | 'onSubmit'>) {
  const [error, setError] = useState('');
  const pending = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    pending.current = true;
    const form = event.currentTarget;
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const fields = new FormData(form);
    const data = form.enctype === 'multipart/form-data' ? fields : new URLSearchParams([...fields] as [string, string][]);
    if (submitter?.name) data.append(submitter.name, submitter.value);
    if (submitter) submitter.disabled = true;
    setError('');
    let message = unreachable;
    try {
      // form.action would return a control named "action", so read the attribute.
      const response = await fetch(form.getAttribute('action')!, { method: 'POST', headers: { Accept: 'application/json' }, body: data });
      const result = await response.json() as { ok?: boolean; location?: string; message?: string };
      if (result.ok && result.location) {
        const target = new URL(result.location, window.location.href).href;
        if (target === window.location.href) window.location.reload();
        else window.location.assign(target);
        return;
      }
      message = result.message || unreachable;
    } catch {
      // The connection failed or the reply was not JSON.
    }
    setError(message);
    if (submitter) submitter.disabled = false;
    pending.current = false;
  }

  return (
    <form method="post" {...props} onSubmit={submit}>
      <ErrorContext value={error}>{children}</ErrorContext>
    </form>
  );
}

/** Where the enclosing form shows its error. The child is a message rendered by the server. */
export function FormError({ children }: { children?: string }) {
  const error = useContext(ErrorContext);
  const element = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (error) element.current?.scrollIntoView({ block: 'nearest' });
  }, [error]);
  const message = error || children;
  return message ? <p ref={element} className="alert" role="alert">{message}</p> : null;
}

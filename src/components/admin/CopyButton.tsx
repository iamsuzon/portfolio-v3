'use client';

import { useState, useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/** Hidden until hydrated, because copying needs JavaScript. */
export function CopyButton({ target, label }: { target: string; label: string }) {
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  const [text, setText] = useState(label);

  async function copy() {
    const field = document.getElementById(target) as HTMLInputElement | HTMLTextAreaElement;
    try {
      await navigator.clipboard.writeText(field.value);
      setText('Copied');
    } catch {
      if (field instanceof HTMLInputElement && field.type === 'password') field.type = 'text';
      field.select();
      setText('Select Copy on your device');
    }
    setTimeout(() => setText(label), 3000);
  }

  return <button type="button" className="button" data-copy={target} hidden={!hydrated} onClick={copy}>{text}</button>;
}

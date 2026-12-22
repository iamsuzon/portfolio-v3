import { useEffect, useRef, useState } from 'react';

/** Status text with a copy action whose confirmation clears itself. */
export function useCopyStatus(initialText: string) {
  const [status, setStatus] = useState(initialText);
  const timers = useRef(new Set<number>());

  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const timer of pending) clearTimeout(timer);
      pending.clear();
    };
  }, []);

  async function copy(value: string, confirmation: string) {
    const initial = status;
    try {
      await navigator.clipboard.writeText(value);
      setStatus(confirmation);
    } catch {
      window.prompt('Select and copy the text below', value);
      return;
    }
    const timer = window.setTimeout(() => {
      timers.current.delete(timer);
      setStatus(current => current !== confirmation ? current : initial === confirmation ? '' : initial);
    }, 3500);
    timers.current.add(timer);
  }

  return [status, copy, setStatus] as const;
}

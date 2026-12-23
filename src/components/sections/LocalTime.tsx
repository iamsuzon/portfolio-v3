'use client';

import { type ReactNode, useMemo, useSyncExternalStore } from 'react';

function subscribe(update: () => void) {
  const timer = setInterval(update, 15000);
  return () => clearInterval(timer);
}

export function LocalTime({ timeZone }: { timeZone: string }): ReactNode {
  const clock = useMemo(() => new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', minute: '2-digit' }), [timeZone]);
  // Empty on the server so hydration cannot disagree about the minute.
  const time = useSyncExternalStore(subscribe, () => clock.format(new Date()), () => '');
  return <span id="localtime">{time}</span>;
}

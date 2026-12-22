'use client';

import { type ReactNode, useSyncExternalStore } from 'react';

const clock = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Dhaka', hour: 'numeric', minute: '2-digit' });
function subscribe(update: () => void) {
  const timer = setInterval(update, 15000);
  return () => clearInterval(timer);
}

export function LocalTime(): ReactNode {
  // Empty on the server so hydration cannot disagree about the minute.
  const time = useSyncExternalStore(subscribe, () => clock.format(new Date()), () => '');
  return <span id="localtime">{time}</span>;
}

const shapes = {
  whatsapp: <>
    <path d="M21.9 11.9a9.9 9.9 0 0 1-14.7 8.65L2 22l1.45-5.1A9.9 9.9 0 1 1 21.9 11.9Z" />
    <path fill="currentColor" stroke="none" d="M8.4 6.6c-.4 0-.7.13-1 .46-.48.51-1.05 1.27-1.05 2.46 0 1.43 1.05 2.88 1.34 3.27.3.4 2.08 3.24 5.13 4.45 2.2.88 2.98.7 3.78.33.65-.3 1.61-1.02 1.61-2.22 0-.3-.08-.44-.39-.59l-2.56-1.23c-.33-.15-.53-.1-.74.18l-1.04 1.24c-.15.17-.32.2-.58.08a8.1 8.1 0 0 1-3.69-3.26c-.15-.25-.07-.41.09-.58.45-.49.77-.87.92-1.2.08-.2.05-.4-.03-.6L9.16 6.94c-.14-.32-.33-.34-.76-.34Z" />
  </>,
  download: <path d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" />,
  chat: <path d="M22 11.6a9.7 9.7 0 0 1-10 9.2c-1.7 0-3.2-.3-4.6-.9L2 21.5l1.7-5.2A8.4 8.4 0 0 1 2 11.6a10 9.2 0 0 1 20 0Z" />,
  mail: <><rect x="2" y="4" width="20" height="16" rx="3" /><path d="m3 6 9 7 9-7" /></>,
  pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="3" /></>,
  copy: <><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8c0 1 .9 2 2 2" /></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  previous: <path d="m14 6-6 6 6 6" />,
  next: <path d="m10 6 6 6-6 6" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  expand: <path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5" />,
  minus: <path d="M5 12h14" />,
  plus: <path d="M5 12h14M12 5v14" />,
  'arrow-left': <path d="M20 12H4m7-7-7 7 7 7" />,
  'arrow-right': <path d="M4 12h16m-7-7 7 7-7 7" />,
};

export type IconName = keyof typeof shapes;

export function Icon({ name }: { name: IconName }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24">{shapes[name]}</svg>;
}

import type { ReactNode } from 'react';
import type { AdminPath } from '@/lib/server/auth';
import { AdminLogo } from './AdminLogo';

const sections: [AdminPath, string, string][] = [
  ['/admin', 'Inquiries', 'M3 13l3-9h12l3 9v7H3z M3 13h5l2 3h4l2-3h5'],
  ['/admin/projects', 'Projects', 'M3 6h6l2 2h10v12H3z M3 10h18'],
  ['/admin/gallery', 'Gallery', 'M3 4h18v16H3z M3 17l6-6 4 4 3-3 5 5 M16 8h.1'],
  ['/admin/about', 'Behind the code', 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 7 0 0 1 16 0H4Z'],
  ['/admin/experience', 'Experience', 'M3 7h18v14H3z M8 7V3h8v4 M3 12l9 2 9-2 M12 12v4'],
  ['/admin/form', 'Contact form', 'M5 3h14v18H5z M9 8h6M9 12h6M9 16h3'],
  ['/admin/google', 'Google notifications', 'M3 5h18v14H3z M3 6l9 7 9-7'],
];

export function AdminShell({ path, children }: { path: AdminPath; children: ReactNode }) {
  const title = sections.find(([href]) => href === path)![1];
  return (
    <div className="admin-layout">
      <aside>
        <AdminLogo />
        <div className="admin-links" role="navigation" aria-label="Administration">
          {sections.map(([href, name, icon]) => (
            <a key={href} href={href} aria-current={href === path ? 'page' : undefined}>
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d={icon} /></svg>{name}
            </a>
          ))}
        </div>
        <form className="logout" method="post" action="/admin/logout"><button>Sign out</button></form>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className="return" href="/">View portfolio</a>
      </aside>
      <section className="admin-body">
        <div className="admin-kicker">Portfolio admin</div>
        <h1>{title}<span>.</span></h1>
        {children}
      </section>
    </div>
  );
}

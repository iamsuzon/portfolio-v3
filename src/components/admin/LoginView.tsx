import type { AdminPath } from '@/lib/server/auth';
import { AdminFormEnhancer, FormError } from './AdminFormEnhancer';
import { AdminLogo } from './AdminLogo';

export function LoginView({ next, message }: { next: AdminPath; message?: string }) {
  return (
    <div className="auth-wrap">
      <AdminLogo />
      <AdminFormEnhancer action="/admin/login" className="auth-form">
        <div className="admin-kicker">Portfolio admin</div>
        <h1>Welcome back<span>.</span></h1>
        <p>Sign in to manage inquiries, your contact form and Google notifications.</p>
        <FormError>{message}</FormError>
        <input type="hidden" name="next" value={next} />
        <label htmlFor="email">Email address</label>
        <input required type="email" name="email" id="email" autoComplete="username" maxLength={254} autoCapitalize="none" spellCheck={false} />
        <label htmlFor="password">Password</label>
        <input required type="password" id="password" name="password" autoComplete="current-password" maxLength={72} />
        <button className="button primary">Sign in</button>
      </AdminFormEnhancer>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a className="return" href="/">Back to portfolio</a>
    </div>
  );
}

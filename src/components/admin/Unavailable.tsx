import { AdminLogo } from './AdminLogo';

export function SignInUnavailable() {
  return (
    <div className="auth-wrap">
      <AdminLogo />
      <div className="auth-form">
        <h1>Sign-in unavailable</h1>
        <p>We couldn’t verify your session. Please try again.</p>
        <a href="/admin/login" className="button primary">Try again</a>
      </div>
    </div>
  );
}

export function ServiceUnavailable() {
  return <p role="alert">Couldn’t reach the service. Please try again.</p>;
}

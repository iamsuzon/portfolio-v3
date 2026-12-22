import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Page not found — DevSuzon' };

export default function NotFound() {
  return (
    <main id="main" className="archive">
      <div className="wrap archive-head">
        <h1>Page not found<span>.</span></h1>
        <div className="row">
          <Link href="/" className="button primary">Home</Link>
          <Link href="/work" className="button">All work</Link>
        </div>
      </div>
    </main>
  );
}

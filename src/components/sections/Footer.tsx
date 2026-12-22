import { Logo } from '@/components/ui/Logo';
import { instagramUrl, linkedinUrl } from '@/data/site';

export function Footer({ logoHref = '/' }: { logoHref?: string }) {
  return (
    <footer className="wrap">
      <Logo href={logoHref} width={26} height={32} />
      <small>© 2026 Mazharul Islam Suzon</small>
      <div className="row">
        <a href={linkedinUrl} rel="noopener" target="_blank">LinkedIn</a>
        <a href={instagramUrl} rel="noopener" target="_blank">Instagram</a>
        <a href="#top">Back to top</a>
      </div>
    </footer>
  );
}

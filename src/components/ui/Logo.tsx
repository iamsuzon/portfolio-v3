import { TransitionLink } from '@/components/navigation/TransitionLink';

export function Logo({ href, width, height }: { href: string; width: number; height: number }) {
  const content = <><img src="/assets/mark.svg" alt="" width={width} height={height} />DevSuzon</>;
  return href.startsWith('#')
    ? <a className="logo" href={href}>{content}</a>
    : <TransitionLink className="logo" href={href}>{content}</TransitionLink>;
}

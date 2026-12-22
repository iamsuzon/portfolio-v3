// Plain elements: each protected page is a fresh request, and next/image adds inline styles the policy blocks.
export function AdminLogo() {
  return (
    // eslint-disable-next-line @next/next/no-html-link-for-pages
    <a className="logo" href="/">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/assets/mark.svg" alt="" width="27" height="34" />DevSuzon
    </a>
  );
}

import type { InboxData } from '@/lib/server/admin-data';

const dates = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' });

export function InboxView({ rows, count, older, before, formEnabled, gmailOn }: InboxData) {
  return (
    <>
      <div className="admin-stats">
        <div>Messages<strong>{count}</strong></div>
        <a href="/admin/form">Contact form<strong>{formEnabled ? 'Open' : 'Paused'}</strong></a>
        <a href="/admin/google">Gmail<strong>{gmailOn ? 'On' : 'Off'}</strong></a>
      </div>
      {rows.map(row => (
        <article key={row.id}>
          <div className="inbox-meta">
            <strong>{row.topic}</strong>
            <time>{dates.format(row.received_at * 1000)} · Dhaka</time>
          </div>
          <h3>{row.name}</h3>
          <a className="reply" href={`mailto:${encodeURIComponent(row.email).replace('%40', '@')}?subject=${encodeURIComponent('Re: ' + row.topic)}`}>{row.email}</a>
          <p>{row.message}</p>
          {row.notification && (
            <small>{row.notification === 'accepted' ? 'Google accepted the email.' : 'Email delivery unconfirmed. Your message is saved here.'}</small>
          )}
        </article>
      ))}
      {!rows.length && <p>No messages yet.</p>}
      <div className="row">
        {before && <a className="button" href="/admin">Latest messages</a>}
        {older && <a className="button" href={`/admin?before=${older}`}>Older messages</a>}
      </div>
    </>
  );
}

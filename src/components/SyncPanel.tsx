import { useEffect, useId, useState, type FormEvent } from 'react';
import { useSync } from '../sync/SyncProvider';
import styles from './SyncPanel.module.css';

function ago(t: number, now: number): string {
  const min = Math.floor((now - t) / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  return `${h} hour${h === 1 ? '' : 's'} ago`;
}

/** Sign in (Google, or an email link) and see sync status. Renders nothing when sync isn't set up. */
export function SyncPanel({ compact = false }: { compact?: boolean }) {
  const sync = useSync();
  const id = useId();
  const [email, setEmail] = useState('');
  const [useEmail, setUseEmail] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  if (sync.status === 'off') return null;
  if (sync.status === 'loading') return <p className={styles.note}>Checking sync…</p>;

  if (sync.user) {
    const message = sync.status === 'error'
      ? `Couldn’t sync (${sync.error}). Your progress is still saved on this device.`
      : sync.status === 'syncing' || !sync.lastSynced
        ? 'Syncing…'
        : `Synced ${ago(sync.lastSynced, now)}`;
    return (
      <div className={styles.panel}>
        <p className={styles.who}>Signed in as <strong>{sync.user.email}</strong></p>
        <p role="status" className={styles.status} data-state={sync.status}>{message}</p>
        <div className={styles.actions}>
          <button type="button" className="btn btn--quiet" onClick={() => void sync.syncNow()} disabled={sync.status === 'syncing'}>Sync now</button>
          <button type="button" className="btn btn--quiet" onClick={() => void sync.signOut()}>Sign out</button>
        </div>
        {!compact && <p className={styles.note}>Signing out keeps your progress on this device.</p>}
      </div>
    );
  }

  if (sync.status === 'link-sent') {
    return (
      <div className={styles.panel}>
        <p role="status" className={styles.status}>Email sent to {sync.linkEmail}. Open the link in it on this device.</p>
        <p className={styles.note}>The link signs in whichever browser opens it. On a phone, press and hold it and choose Open in Safari or Chrome.</p>
        <button type="button" className={`btn btn--quiet ${styles.secondary}`} onClick={sync.cancelLink}>Back</button>
      </div>
    );
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const value = email.trim();
    if (value) void sync.sendLink(value);
  }
  return (
    <div className={styles.panel}>
      {!compact && <p className={styles.note}>Sign in to keep your progress on your phone and laptop in step.</p>}
      {sync.googleReady && (
        <button type="button" className={`btn ${styles.google}`} disabled={leaving}
          onClick={() => { setLeaving(true); void sync.signInWithGoogle().finally(() => setLeaving(false)); }}>
          <GoogleG />{leaving ? 'Opening Google…' : 'Continue with Google'}
        </button>
      )}
      {sync.googleReady && !useEmail ? (
        <button type="button" className={`${styles.textLink} ${styles.secondary}`} onClick={() => setUseEmail(true)}>Use email instead</button>
      ) : (
        <form onSubmit={submit} className={styles.row}>
          <label htmlFor={`${id}-email`} className={styles.label}>Email</label>
          <input id={`${id}-email`} type="email" className={styles.input} value={email} onChange={(e) => setEmail(e.target.value)}
            autoComplete="email" inputMode="email" placeholder="you@example.com" required />
          <button type="submit" className="btn btn--quiet">Email me a link</button>
        </form>
      )}
      {sync.status === 'error' && sync.error && <p role="alert" className={styles.status} data-state="error">{sync.error}</p>}
    </div>
  );
}

/** Google's "G" mark (brand colours, as Google's sign-in guidelines ask). */
function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z" />
      <path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.8l7.9-6.2z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-5 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-10l-7.9 6.2C6.6 42.6 14.6 48 24 48z" />
    </svg>
  );
}

import { type FormEvent, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { HARD_MAX_GUESTS } from '../../config/schema';
import { TV_SCENES, type TvScene } from '../../config/tv';
import { api, ApiError, type Draft, type Rsvp, type Session } from './api';
import { fold, repeatedNames, summarize } from './summary';

const when = (iso: string) => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

const Mark = () => (
  <svg className="mark" viewBox="0 0 32 40" aria-hidden="true">
    <path className="lit" d="M3 38V16a13 13 0 0 1 26 0v22Z" /><path d="M3 38V16a13 13 0 0 1 26 0v22M9.5 38V6M16 38V3M22.5 38V6M0 38h32" />
  </svg>
);

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <h2>{title}</h2>
      {children}
    </dialog>
  );
}

function Login({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try { await api.login(password); onDone(); } catch (x) { setError((x as Error).message); setBusy(false); }
  };
  return (
    <main className="gate-page">
      <Mark />
      <h1>Guest list</h1>
      <p>New Year’s Celebration 2027</p>
      <form onSubmit={submit}>
        <input type="text" name="username" value="organizer" autoComplete="username" readOnly hidden />
        <label htmlFor="password">Organizer password</label>
        <input id="password" type="password" autoComplete="current-password" autoFocus required value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  );
}

function Editor({ rsvp, onClose, onSaved }: { rsvp: Rsvp | null; onClose: () => void; onSaved: (note: string) => void }) {
  const [name, setName] = useState(rsvp?.name ?? '');
  const [attending, setAttending] = useState(rsvp?.attending ?? true);
  const [guests, setGuests] = useState(String(rsvp?.guests || 1));
  const [message, setMessage] = useState(rsvp?.message ?? '');
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const draft: Draft = { name, attending, guests: attending ? Number(guests) : 0, message };
    try {
      await (rsvp ? api.edit(rsvp, draft) : api.add(draft));
      onSaved(rsvp ? `Saved ${name.trim()}.` : `Added ${name.trim()}.`);
    } catch (x) { setError(x as ApiError); setBusy(false); }
  };
  return (
    <Modal title={rsvp ? 'Edit reply' : 'Add a reply'} onClose={onClose}>
      <form onSubmit={save}>
        <label htmlFor="e-name">Household name</label>
        <input id="e-name" required minLength={2} maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
        <fieldset>
          <legend>Attending?</legend>
          <label><input type="radio" name="attending" checked={attending} onChange={() => setAttending(true)} /> Yes</label>
          <label><input type="radio" name="attending" checked={!attending} onChange={() => setAttending(false)} /> No</label>
        </fieldset>
        {attending && <>
          <label htmlFor="e-guests">Number of guests</label>
          <input id="e-guests" type="number" inputMode="numeric" required min={1} max={HARD_MAX_GUESTS} value={guests} onChange={(e) => setGuests(e.target.value)} />
        </>}
        <label htmlFor="e-message">Message or note</label>
        <textarea id="e-message" rows={3} maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} />
        {error && <p className="error" role="alert">{Object.values(error.fields)[0] ?? error.message}</p>}
        <div className="dialog-actions">
          <button type="button" onClick={onClose}>Cancel</button>
          <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}

function Remove({ rsvp, onClose, onSaved }: { rsvp: Rsvp; onClose: () => void; onSaved: (note: string) => void }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { await api.remove(rsvp.id); onSaved(`Deleted ${rsvp.name}.`); } catch (x) { setError((x as Error).message); setBusy(false); }
  };
  return (
    <Modal title="Delete this reply?" onClose={onClose}>
      <p><strong>{rsvp.name}</strong> will be removed from the guest list. This cannot be undone.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="dialog-actions">
        <button type="button" autoFocus onClick={onClose}>Keep it</button>
        <button type="button" className="danger" disabled={busy} onClick={go}>{busy ? 'Deleting…' : 'Delete reply'}</button>
      </div>
    </Modal>
  );
}

/** Changes what the party TV shows, from any phone that is signed in. */
function TvRemote() {
  const [scene, setScene] = useState<TvScene | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { api.tv().then(setScene, (e: Error) => setError(e.message)); }, []);
  const choose = (next: TvScene) => { setError(''); api.showOnTv(next).then(setScene, (e: Error) => setError(e.message)); };
  return (
    <section className="tv" aria-label="Party TV">
      <h2>On the TV</h2>
      <div>{TV_SCENES.map(([id, label]) => <button key={id} type="button" aria-pressed={scene === id} onClick={() => choose(id)}>{label}</button>)}</div>
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}

type Filter = 'all' | 'yes' | 'no';

function Dashboard({ session, onSignedOut }: { session: Session; onSignedOut: () => void }) {
  const [rsvps, setRsvps] = useState<Rsvp[] | null>(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Rsvp | 'new' | null>(null);
  const [removing, setRemoving] = useState<Rsvp | null>(null);

  const refresh = useCallback(async () => {
    try { setRsvps(await api.list()); setError(''); } catch (x) {
      const e = x as ApiError;
      if (e.code === 'signed_out' && session.mode === 'password') onSignedOut();
      else setError(e.message);
    }
  }, [session.mode, onSignedOut]);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => document.visibilityState === 'visible' && void refresh(), 60_000);
    const back = () => document.visibilityState === 'visible' && void refresh();
    document.addEventListener('visibilitychange', back);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', back); };
  }, [refresh]);

  const saved = (text: string) => { setEditing(null); setRemoving(null); setNote(text); void refresh(); };
  const signOut = async () => {
    if (session.mode === 'access') { location.assign('/cdn-cgi/access/logout'); return; }
    try { await api.logout(); onSignedOut(); } catch (x) { setError((x as Error).message); }
  };

  const all = rsvps ?? [];
  const totals = summarize(all);
  const repeated = repeatedNames(all);
  const wanted = fold(search);
  const shown = all.filter((r) => (filter === 'all' || r.attending === (filter === 'yes')) && (!wanted || fold(`${r.name} ${r.message}`).includes(wanted)));
  const figures = [['Replies', totals.replies], ['Households attending', totals.attending], ['Households declining', totals.declined]] as const;

  return (
    <>
      <header className="top">
        <Mark />
        <h1>Guest list <span>New Year’s Celebration 2027</span></h1>
        <button type="button" onClick={signOut}>Sign out</button>
      </header>
      <main className="board">
        {error && <p className="error banner" role="alert">{error} <button type="button" onClick={refresh}>Try again</button></p>}
        <TvRemote />
        <dl className="figures">
          <div className="lead"><dt>Guests expected</dt><dd>{rsvps ? totals.guests : '–'}</dd></div>
          {figures.map(([label, n]) => <div key={label}><dt>{label}</dt><dd>{rsvps ? n : '–'}</dd></div>)}
        </dl>

        <div className="tools">
          <input type="search" aria-label="Search names and messages" placeholder="Search names and messages" value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="filter" role="group" aria-label="Show">
            {([['all', 'All'], ['yes', 'Attending'], ['no', 'Declining']] as const).map(([key, label]) => (
              <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}</button>
            ))}
          </div>
          <a className="btn" href="/api/export.csv" download>Export CSV</a>
          <button type="button" className="primary" onClick={() => setEditing('new')}>Add a reply</button>
        </div>
        <p className="note" role="status">{note}</p>

        {rsvps === null ? !error && <p className="empty">Loading the guest list…</p>
          : shown.length === 0 ? <p className="empty">{all.length ? 'No replies match.' : 'No replies yet. They will appear here as guests answer.'}</p>
          : (
            <table>
              <thead><tr><th>Household</th><th>Reply</th><th className="num">Guests</th><th>Message</th><th>Last updated</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.id}>
                    <td className="who"><strong>{r.name}</strong>
                      {r.source === 'organizer' && <small>Added by an organizer</small>}
                      {repeated.has(fold(r.name)) && <small className="warn">Same name on another reply</small>}
                    </td>
                    <td className="reply"><span className={r.attending ? 'yes' : 'no'}>{r.attending ? 'Attending' : 'Declined'}</span></td>
                    <td className="num" data-label="Guests">{r.attending ? r.guests : '–'}</td>
                    <td className={`message ${r.message ? '' : 'blank'}`}>{r.message || '–'}</td>
                    <td className="date"><time dateTime={r.updatedAt}>{when(r.updatedAt)}</time></td>
                    <td className="actions">
                      <button type="button" onClick={() => setEditing(r)} aria-label={`Edit ${r.name}`}>Edit</button>
                      <button type="button" onClick={() => setRemoving(r)} aria-label={`Delete ${r.name}`}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
      </main>
      {editing && <Editor rsvp={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={saved} />}
      {removing && <Remove rsvp={removing} onClose={() => setRemoving(null)} onSaved={saved} />}
    </>
  );
}

export function Admin() {
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState('');
  const check = useCallback(() => { api.session().then(setSession, (e: Error) => setError(e.message)); }, []);
  useEffect(check, [check]);

  if (error) return <main className="gate-page"><Mark /><h1>Guest list</h1><p role="alert">{error}</p><button className="primary" onClick={() => location.reload()}>Reload</button></main>;
  if (!session) return <main className="gate-page"><p role="status">Opening the guest list…</p></main>;
  if (session.signedIn) return <Dashboard session={session} onSignedOut={check} />;
  if (session.mode === 'password') return <Login onDone={check} />;
  return <main className="gate-page"><Mark /><h1>Locked</h1><p>Sign-in is not set up yet. Follow “Protect the dashboard” in docs/DEPLOYMENT.md.</p></main>;
}

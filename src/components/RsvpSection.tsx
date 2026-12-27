import { type FormEvent, useEffect, useRef, useState } from 'react';
import { party } from '../../config/party.config';
import { formatDate, isRsvpOpen } from '../../config/schema';
import { ApiError, changeRsvp, editLink, isConnected, loadRsvp, newToken, type Rsvp, savedToken, saveToken, sendRsvp } from '../api';
import { Gate } from './Art';
import { Turnstile } from './Turnstile';

type View = 'loading' | 'form' | 'done';
const { maxGuests, deadline, contactNote } = party.rsvp;
const MESSAGE_MAX = 500;

function Confirmation({ rsvp, token, onEdit }: { rsvp: Rsvp; token: string; onEdit: () => void }) {
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no');
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  const copy = () =>
    navigator.clipboard.writeText(editLink(token)).then(() => setCopied('yes'), () => setCopied('failed'));
  const places = rsvp.guests === 1 ? 'a place for you' : `places for ${rsvp.guests} of you`;
  return (
    <div className="confirmation">
      <h2 ref={heading} tabIndex={-1}>Thank you, {rsvp.name}!</h2>
      <p className="lede">
        {rsvp.attending
          ? `We are so happy you will be with us. We have saved ${places}, and we cannot wait to welcome 2027 together.`
          : 'Thank you for letting us know. We will miss you, and we will raise a glass to you. Καλή Χρονιά!'}
      </p>
      {rsvp.message && <blockquote>{rsvp.message}</blockquote>}
      {isRsvpOpen(party) && (
        <>
          <button className="button" type="button" onClick={onEdit}>Change my reply</button>
          <div className="edit-link">
            <p>This device remembers your reply. To change it from another one, keep your private link. Anyone who has it can edit your reply.</p>
            <button className="text-button" type="button" onClick={copy}>{copied === 'yes' ? 'Link copied' : 'Copy my private link'}</button>
            {copied === 'failed' && <input aria-label="Your private link" readOnly value={editLink(token)} onFocus={(e) => e.target.select()} />}
            <span className="sr-only" role="status">{copied === 'yes' ? 'Link copied' : ''}</span>
          </div>
        </>
      )}
    </div>
  );
}

export function RsvpSection() {
  const [token, setToken] = useState(savedToken);
  const [view, setView] = useState<View>(token && isConnected ? 'loading' : 'form');
  const [saved, setSaved] = useState<Rsvp | null>(null);

  const [name, setName] = useState('');
  const [attending, setAttending] = useState<boolean | null>(null);
  const [guests, setGuests] = useState('');
  const [message, setMessage] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');
  const [sending, setSending] = useState(false);
  const [challenge, setChallenge] = useState('');
  const [attempt, setAttempt] = useState(0);
  const pending = useRef<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const section = useRef<HTMLElement>(null);
  const isOpen = isRsvpOpen(party);

  const show = (rsvp: Rsvp) => {
    setSaved(rsvp);
    setName(rsvp.name);
    setAttending(rsvp.attending);
    setGuests(rsvp.attending ? String(rsvp.guests) : '');
    setMessage(rsvp.message);
    setView('done');
  };
  const forget = () => {
    saveToken(null);
    setToken(null);
    setSaved(null);
  };

  const [loadTry, setLoadTry] = useState(0);
  const [loadError, setLoadError] = useState('');
  useEffect(() => {
    if (!token || !isConnected || saved) return;
    let gone = false;
    setLoadError('');
    loadRsvp(token).then((r) => !gone && show(r), (error: ApiError) => {
      if (gone) return;
      if (error.code === 'not_found' || error.code === 'no_token') { forget(); setView('form'); }
      else setLoadError(error.message);
    });
    return () => { gone = true; };
  }, [token, loadTry]);

  // Someone opening their edit link wants the reply, not the top of the page.
  const cameToEdit = useRef(performance.getEntriesByType('navigation').some((n) => n.name.includes('#edit=')));
  useEffect(() => {
    if (view !== 'loading' && cameToEdit.current) { cameToEdit.current = false; section.current?.scrollIntoView(); }
  }, [view]);

  function check(): Record<string, string> {
    const found: Record<string, string> = {};
    if (name.trim().length < 2) found.name = 'Please enter your name or family name.';
    if (attending === null) found.attending = 'Please choose yes or no.';
    const n = Number(guests);
    if (attending && (!guests || !Number.isInteger(n) || n < 1 || n > maxGuests))
      found.guests = `Please enter a number from 1 to ${maxGuests}, including yourself.`;
    return found;
  }
  const clear = (key: string) => setErrors(({ [key]: _, ...rest }) => rest);
  function showErrors(found: Record<string, string>) {
    setErrors(found);
    const first = ['name', 'attending', 'guests', 'message'].find((k) => found[k]);
    if (first) form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sending) return;
    const found = check();
    showErrors(found);
    setNotice('');
    if (Object.keys(found).length) return;
    if (!saved && !challenge) {
      setNotice('One moment: the security check is still finishing. Please press the button again.');
      return;
    }
    const draft = { name: name.trim(), attending: attending!, guests: attending ? Number(guests) : 0, message: message.trim() };
    setSending(true);
    try {
      if (saved && token) show(await changeRsvp(draft, token));
      else {
        // Keep one token across retries so a lost answer cannot create a second reply.
        pending.current ??= newToken();
        const rsvp = await sendRsvp(draft, pending.current, challenge);
        saveToken(pending.current);
        setToken(pending.current);
        show(rsvp);
      }
      section.current?.scrollIntoView();
    } catch (e) {
      const error = e as ApiError;
      if (saved && error.code === 'not_found') { forget(); pending.current = null; }
      if (Object.keys(error.fields ?? {}).length) showErrors(error.fields);
      setNotice(error.message);
    } finally {
      setSending(false);
      setChallenge('');
      setAttempt((n) => n + 1);
    }
  }

  const describe = (key: string) => (errors[key] ? { 'aria-invalid': true, 'aria-describedby': `${key}-error` } : {});
  const problem = (key: string) => errors[key] && <p className="field-error" id={`${key}-error`}>{errors[key]}</p>;

  return (
    <section className="rsvp" id="rsvp" ref={section} aria-label="RSVP">
      <div className="rsvp-gate"><Gate open={view === 'done' ? Boolean(saved?.attending) : attending === true} /></div>
      <div className="rsvp-body">
        {view === 'loading' && (loadError
          ? <div><h2>{party.wording.rsvpTitle}</h2><p className="notice" role="alert">{loadError}</p><button className="button" type="button" onClick={() => setLoadTry((n) => n + 1)}>Try again</button></div>
          : <p className="lede" role="status">Finding your reply…</p>)}
        {view === 'done' && saved && token && <Confirmation rsvp={saved} token={token} onEdit={() => { setNotice(''); setErrors({}); setView('form'); }} />}
        {view === 'form' && !isOpen && (
          <div><h2>Replies are now closed</h2><p className="lede">If your plans have changed, please contact us directly. {contactNote}</p></div>
        )}
        {view === 'form' && isOpen && (
          <form ref={form} onSubmit={submit} noValidate>
            <h2>{saved ? 'Change your reply' : party.wording.rsvpTitle}</h2>
            <p className="lede">
              {party.wording.rsvpIntro}{deadline && ` Kindly reply by ${formatDate(deadline, false)}.`}
            </p>

            <div className="field">
              <label htmlFor="name">Full name or family name</label>
              <input id="name" name="name" autoComplete="name" maxLength={100} value={name} onChange={(e) => { setName(e.target.value); clear('name'); }} {...describe('name')} />
              {problem('name')}
            </div>

            <fieldset className="field" {...describe('attending')}>
              <legend>Will you be joining us?</legend>
              <div className="choices">
                {([[true, 'Yes, with joy'], [false, 'Sadly, no']] as const).map(([value, label]) => (
                  <label key={label}>
                    <input type="radio" name="attending" checked={attending === value} onChange={() => { setAttending(value); clear('attending'); clear('guests'); }} />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
              {problem('attending')}
            </fieldset>

            {attending && (
              <div className="field guests-field">
                <label htmlFor="guests">About how many of you, including yourself?</label>
                <input id="guests" name="guests" type="number" inputMode="numeric" min={1} max={maxGuests} value={guests} onChange={(e) => { setGuests(e.target.value); clear('guests'); }} {...describe('guests')} />
                {problem('guests')}
              </div>
            )}

            <div className="field">
              <label htmlFor="message">A message or special note <span className="optional">(optional)</span></label>
              <textarea id="message" name="message" rows={3} maxLength={MESSAGE_MAX} value={message} onChange={(e) => setMessage(e.target.value)} {...describe('message')} />
              {problem('message')}
            </div>

            {!isConnected && <p className="notice" role="alert">Replies open soon. {contactNote ?? 'Please check back shortly.'}</p>}
            {notice && <p className="notice" role="alert">{notice} {contactNote}</p>}
            {isConnected && !saved && (
              <Turnstile attempt={attempt} onToken={setChallenge} onFail={() => setNotice('The security check could not load. Please reload the page, or open it in your phone’s regular browser.')} />
            )}
            <div className="form-actions">
              <button className="button" type="submit" disabled={!isConnected || sending}>{sending ? 'Sending…' : saved ? 'Save changes' : 'Send my reply'}</button>
              {saved && <button className="text-button" type="button" onClick={() => show(saved)}>Keep it as it was</button>}
            </div>
            <p className="privacy">Only the hosts can see your reply.</p>
          </form>
        )}
      </div>
    </section>
  );
}

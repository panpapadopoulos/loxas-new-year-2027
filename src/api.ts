export interface Rsvp {
  name: string;
  attending: boolean;
  guests: number;
  message: string;
  updatedAt: string;
}
export type RsvpDraft = Omit<Rsvp, 'updatedAt'>;

const API = import.meta.env.VITE_API_URL?.replace(/\/$/, '') ?? '';
export const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY ?? '';
export const isConnected = Boolean(API && TURNSTILE_SITE_KEY);

export class ApiError extends Error {
  constructor(readonly code: string, message: string, readonly fields: Record<string, string> = {}) {
    super(message);
  }
}

async function call(path: string, init: RequestInit): Promise<Rsvp> {
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, { ...init, signal: AbortSignal.timeout(20000) });
  } catch {
    throw new ApiError('offline', 'We could not reach the guest list. Please check your connection and try again.');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || !body?.rsvp)
    throw new ApiError(body?.error ?? 'server_error', body?.message ?? 'Something went wrong. Please try again.', body?.fields);
  return body.rsvp;
}

export const sendRsvp = (draft: RsvpDraft, editToken: string, turnstileToken: string) =>
  call('/api/rsvp', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...draft, editToken, turnstileToken }),
  });
export const loadRsvp = (token: string) => call('/api/rsvp/mine', { headers: { authorization: `Bearer ${token}` } });
export const changeRsvp = (draft: RsvpDraft, token: string) =>
  call('/api/rsvp/mine', {
    method: 'PUT',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify(draft),
  });

export async function loadTv(): Promise<{ scene: string; updatedAt: string }> {
  const response = await fetch(`${API}/api/tv`);
  if (!response.ok) throw new Error('TV state unavailable');
  return response.json();
}

/* ── The guest's private token ───────────────────────────────────
   Kept in this browser, and carried in the edit link after a "#",
   a part of the address that browsers never send to a server.      */

const KEY = 'rsvp-2027-token';
const VALID = /^[A-Za-z0-9_-]{43}$/;
let memory: string | null = null; // for browsers that block storage

export function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function saveToken(token: string | null) {
  memory = token;
  try {
    if (token) localStorage.setItem(KEY, token);
    else localStorage.removeItem(KEY);
  } catch { /* storage is blocked; memory still works for this visit */ }
}
export function savedToken(): string | null {
  const fromLink = location.hash.match(/^#edit=(.+)$/)?.[1];
  if (fromLink) {
    // Take it out of the address bar so it is not shared by accident.
    history.replaceState(null, '', location.pathname + location.search);
    if (VALID.test(fromLink)) saveToken(fromLink);
  }
  try {
    memory = localStorage.getItem(KEY) ?? memory;
  } catch { /* as above */ }
  return memory && VALID.test(memory) ? memory : null;
}
export const editLink = (token: string) => `${location.origin}${location.pathname}#edit=${token}`;

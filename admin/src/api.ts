import type { TvScene } from '../../config/tv';

export interface Rsvp {
  id: string; name: string; attending: boolean; guests: number; message: string;
  source: 'guest' | 'organizer'; createdAt: string; updatedAt: string;
}
export type Draft = Pick<Rsvp, 'name' | 'attending' | 'guests' | 'message'>;
export interface Session { mode: 'access' | 'password' | 'locked'; signedIn: boolean }

export class ApiError extends Error {
  constructor(readonly code: string, message: string, readonly fields: Record<string, string> = {}) { super(message); }
}

async function call<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: 'manual', // an expired Cloudflare Access session answers with a redirect
    });
  } catch {
    throw new ApiError('offline', 'No connection. Please check your internet and try again.');
  }
  if (response.type === 'opaqueredirect') throw new ApiError('signed_out', 'Your session ended. Please reload the page.');
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(data?.error ?? 'server_error', data?.message ?? 'Something went wrong. Please try again.', data?.fields);
  return data as T;
}

export const api = {
  session: () => call<Session>('/api/session'),
  login: (password: string) => call('/api/login', 'POST', { password }),
  logout: () => call('/api/logout', 'POST'),
  list: () => call<{ rsvps: Rsvp[] }>('/api/rsvps').then((r) => r.rsvps),
  add: (draft: Draft) => call('/api/rsvps', 'POST', draft),
  edit: (r: Rsvp, draft: Draft) => call(`/api/rsvps/${r.id}`, 'PUT', { ...draft, updatedAt: r.updatedAt }),
  tv: () => call<{ scene: TvScene }>('/api/tv').then((r) => r.scene),
  showOnTv: (scene: TvScene) => call<{ scene: TvScene }>('/api/tv', 'PUT', { scene }).then((r) => r.scene),
  remove: (id: string) => call(`/api/rsvps/${id}`, 'DELETE'),
};

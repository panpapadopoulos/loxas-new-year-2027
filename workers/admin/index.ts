/** Organizer dashboard: serves the page and its API from one origin, behind one lock. */
import { isTvScene } from '../../config/tv';
import { HARD_MAX_GUESTS } from '../../config/schema';
import { errorResponse, HttpError, json, readJson } from '../shared/http';
import { limitBurst, limitWindow } from '../shared/rate-limit';
import { readTv } from '../shared/tv';
import { validateRsvp } from '../shared/rsvp';
import { authMode, clearedCookie, isOrganizer, login } from './auth';
import { toCsv } from './csv';

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  BURST_LIMITER: RateLimit;
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  ADMIN_PASSWORD?: string;
}

export interface AdminRsvp {
  id: string;
  name: string;
  attending: boolean;
  guests: number;
  message: string;
  source: 'guest' | 'organizer';
  createdAt: string;
  updatedAt: string;
}

type Row = Omit<AdminRsvp, 'attending' | 'createdAt' | 'updatedAt'> & {
  attending: number; created_at: string; updated_at: string;
};
// token_hash is left out on purpose: the dashboard never needs it.
const COLUMNS = 'id, name, attending, guests, message, source, created_at, updated_at';
const present = ({ attending, created_at, updated_at, ...r }: Row): AdminRsvp => ({
  ...r, attending: attending === 1, createdAt: created_at, updatedAt: updated_at,
});

async function list(env: Env): Promise<AdminRsvp[]> {
  const { results } = await env.DB.prepare(`SELECT ${COLUMNS} FROM rsvps ORDER BY updated_at DESC`).all<Row>();
  return results.map(present);
}

function validOrThrow(body: unknown) {
  const result = validateRsvp(body, HARD_MAX_GUESTS); // organizers may exceed the guests' own limit
  if (!result.ok) throw new HttpError(422, 'invalid', 'Please check the highlighted fields.', result.errors);
  return result.value;
}

const gone = () => new HttpError(404, 'not_found', 'That reply no longer exists.');

async function add(request: Request, env: Env): Promise<Response> {
  const r = validOrThrow(await readJson(request));
  const now = new Date().toISOString();
  const row = await env.DB.prepare(
    `INSERT INTO rsvps (id, name, attending, guests, message, source, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'organizer', ?, ?) RETURNING ${COLUMNS}`,
  ).bind(crypto.randomUUID(), r.name, Number(r.attending), r.guests, r.message, now, now).first<Row>();
  return json({ rsvp: present(row!) }, 201);
}

async function edit(id: string, request: Request, env: Env): Promise<Response> {
  const body = (await readJson(request)) as Record<string, unknown> | null;
  const r = validOrThrow(body);
  // Only save over the version the organizer was looking at.
  const row = await env.DB.prepare(
    `UPDATE rsvps SET name = ?, attending = ?, guests = ?, message = ?, updated_at = ?
     WHERE id = ? AND updated_at = ? RETURNING ${COLUMNS}`,
  ).bind(r.name, Number(r.attending), r.guests, r.message, new Date().toISOString(), id, String(body?.updatedAt ?? '')).first<Row>();
  if (row) return json({ rsvp: present(row) });
  if (!(await env.DB.prepare('SELECT 1 FROM rsvps WHERE id = ?').bind(id).first())) throw gone();
  throw new HttpError(409, 'changed', 'This reply changed while you were editing. Close this and open it again.');
}

async function remove(id: string, env: Env): Promise<Response> {
  const { meta } = await env.DB.prepare('DELETE FROM rsvps WHERE id = ?').bind(id).run();
  if (!meta.changes) throw gone();
  return json({ ok: true });
}

async function api(request: Request, env: Env, url: URL): Promise<Response> {
  const { method } = request;
  await limitBurst(env.BURST_LIMITER, request);

  // Another website must not be able to act with an organizer's sign-in.
  if (method !== 'GET' && request.headers.get('origin') !== url.origin)
    throw new HttpError(403, 'forbidden_origin', 'Not allowed.');

  if (url.pathname === '/api/session' && method === 'GET')
    return json({ mode: authMode(env), signedIn: await isOrganizer(request, env) });
  if (url.pathname === '/api/login' && method === 'POST') {
    const body = (await readJson(request)) as { password?: unknown } | null;
    if (authMode(env) === 'password') await limitWindow(env.DB, env.ADMIN_PASSWORD!, request, 'login', 8, 900);
    return json({ ok: true }, 200, { 'set-cookie': await login(body?.password, env) });
  }
  if (url.pathname === '/api/logout' && method === 'POST') return json({ ok: true }, 200, { 'set-cookie': clearedCookie });

  if (!(await isOrganizer(request, env))) throw new HttpError(401, 'signed_out', 'Please sign in.');

  if (url.pathname === '/api/rsvps' && method === 'GET') return json({ rsvps: await list(env) });
  if (url.pathname === '/api/rsvps' && method === 'POST') return add(request, env);
  if (url.pathname === '/api/export.csv' && method === 'GET')
    return new Response(toCsv(await list(env)), {
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': `attachment; filename="rsvps-${new Date().toISOString().slice(0, 10)}.csv"`,
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
      },
    });
  if (url.pathname === '/api/tv' && method === 'GET') return json(await readTv(env.DB));
  if (url.pathname === '/api/tv' && method === 'PUT') {
    const { scene } = ((await readJson(request)) ?? {}) as { scene?: unknown };
    if (!isTvScene(scene)) throw new HttpError(422, 'invalid', 'The TV has no such screen.');
    await env.DB.prepare('UPDATE tv_screen SET scene = ?, updated_at = ? WHERE id = 1').bind(scene, new Date().toISOString()).run();
    return json(await readTv(env.DB));
  }
  const id = url.pathname.match(/^\/api\/rsvps\/([0-9a-f-]{36})$/)?.[1];
  if (id && method === 'PUT') return edit(id, request, env);
  if (id && method === 'DELETE') return remove(id, env);
  throw new HttpError(404, 'no_route', 'Not found.');
}

async function page(request: Request, env: Env): Promise<Response> {
  // With Access on, not even the empty page is served without a valid sign-in.
  if (authMode(env) === 'access' && !(await isOrganizer(request, env)))
    return new Response('Please sign in through Cloudflare Access.', { status: 403 });
  const asset = await env.ASSETS.fetch(request);
  const response = new Response(asset.body, asset);
  response.headers.set(
    'content-security-policy',
    "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  );
  response.headers.set('x-content-type-options', 'nosniff');
  response.headers.set('referrer-policy', 'no-referrer');
  response.headers.set('x-robots-tag', 'noindex, nofollow');
  return response;
}

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    return (url.pathname.startsWith('/api/') ? api(request, env, url) : page(request, env)).catch(errorResponse);
  },
} satisfies ExportedHandler<Env>;

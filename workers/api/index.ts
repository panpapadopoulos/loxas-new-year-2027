/**
 * Public RSVP API. It can create a reply, and read or change ONE reply for whoever
 * holds its private token. It has no route that lists guests: that lives in the
 * separate admin Worker.
 */
import { party } from '../../config/party.config';
import { isRsvpOpen } from '../../config/schema';
import { sha256 } from '../shared/crypto';
import { errorResponse, HttpError, json, readJson } from '../shared/http';
import { limitBurst, limitWindow } from '../shared/rate-limit';
import { readTv } from '../shared/tv';
import { validateRsvp } from '../shared/rsvp';
import { verifyTurnstile } from './turnstile';

export interface Env {
  DB: D1Database;
  BURST_LIMITER: RateLimit;
  ALLOWED_ORIGINS: string;
  ENVIRONMENT: string;
  TURNSTILE_SECRET_KEY: string;
}

const TOKEN = /^[A-Za-z0-9_-]{43}$/; // 32 random bytes, base64url

interface Row {
  name: string;
  attending: number;
  guests: number;
  message: string;
  updated_at: string;
}
const COLUMNS = 'name, attending, guests, message, updated_at';
const present = (r: Row) => ({
  name: r.name, attending: r.attending === 1, guests: r.guests, message: r.message, updatedAt: r.updated_at,
});

export const allowedOrigins = (env: Env) =>
  env.ALLOWED_ORIGINS.split(',').map((o) => o.trim().replace(/\/$/, '')).filter(Boolean);

function corsHeaders(origin: string): Record<string, string> {
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'GET, POST, PUT, OPTIONS',
    'access-control-allow-headers': 'content-type, authorization',
    'access-control-max-age': '86400',
    vary: 'Origin',
  };
}

function requireOpen() {
  if (!isRsvpOpen(party)) throw new HttpError(403, 'closed', 'Replies are now closed. Please contact us directly.');
}

function validOrThrow(body: unknown) {
  const result = validateRsvp(body);
  if (!result.ok) throw new HttpError(422, 'invalid', 'Please check the highlighted fields.', result.errors);
  return result.value;
}

async function bearerHash(request: Request): Promise<string> {
  const token = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  if (!TOKEN.test(token)) throw new HttpError(401, 'no_token', 'This edit link is not valid.');
  return sha256(token);
}

const notFound = () => new HttpError(404, 'not_found', 'We could not find that reply. You can send a new one.');

async function create(request: Request, env: Env): Promise<Response> {
  requireOpen();
  const body = (await readJson(request)) as Record<string, unknown> | null;
  const input = validOrThrow(body);
  const editToken = body?.editToken;
  if (typeof editToken !== 'string' || !TOKEN.test(editToken))
    throw new HttpError(400, 'bad_token', 'Please reload the page and try again.');

  await limitWindow(env.DB, env.TURNSTILE_SECRET_KEY, request, 'create', 15, 3600);
  await verifyTurnstile(body?.turnstileToken, request, env);

  // The guest's browser makes the token, so a retry after a dropped connection
  // lands on the same row instead of counting the household twice.
  const now = new Date().toISOString();
  const row = await env.DB.prepare(
    `INSERT INTO rsvps (id, token_hash, name, attending, guests, message, source, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'guest', ?, ?)
     ON CONFLICT (token_hash) DO UPDATE SET
       name = excluded.name, attending = excluded.attending, guests = excluded.guests,
       message = excluded.message, updated_at = excluded.updated_at
     RETURNING ${COLUMNS}`,
  )
    .bind(crypto.randomUUID(), await sha256(editToken), input.name, Number(input.attending), input.guests, input.message, now, now)
    .first<Row>();
  return json({ rsvp: present(row!) }, 201);
}

async function read(request: Request, env: Env): Promise<Response> {
  const row = await env.DB.prepare(`SELECT ${COLUMNS} FROM rsvps WHERE token_hash = ?`)
    .bind(await bearerHash(request)).first<Row>();
  if (!row) throw notFound();
  return json({ rsvp: present(row) });
}

async function update(request: Request, env: Env): Promise<Response> {
  requireOpen();
  const hash = await bearerHash(request);
  const input = validOrThrow(await readJson(request));
  const row = await env.DB.prepare(
    `UPDATE rsvps SET name = ?, attending = ?, guests = ?, message = ?, updated_at = ?
     WHERE token_hash = ? RETURNING ${COLUMNS}`,
  )
    .bind(input.name, Number(input.attending), input.guests, input.message, new Date().toISOString(), hash)
    .first<Row>();
  if (!row) throw notFound();
  return json({ rsvp: present(row) });
}

async function route(request: Request, env: Env): Promise<Response> {
  const { pathname } = new URL(request.url);
  // The TV asks every few seconds from the guests' own Wi-Fi; it must not use up their limit.
  if (pathname === '/api/tv' && request.method === 'GET') return json(await readTv(env.DB));
  await limitBurst(env.BURST_LIMITER, request);
  if (pathname === '/api/rsvp' && request.method === 'POST') return create(request, env);
  if (pathname === '/api/rsvp/mine' && request.method === 'GET') return read(request, env);
  if (pathname === '/api/rsvp/mine' && request.method === 'PUT') return update(request, env);
  throw new HttpError(404, 'no_route', 'Not found.');
}

export default {
  async fetch(request, env): Promise<Response> {
    if (new URL(request.url).pathname === '/api/health') return json({ ok: true });

    const origin = request.headers.get('origin');
    if (!origin || !allowedOrigins(env).includes(origin))
      return json({ error: 'forbidden_origin', message: 'Not allowed.' }, 403, { vary: 'Origin' });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(origin) });

    const response = await route(request, env).catch(errorResponse);
    for (const [k, v] of Object.entries(corsHeaders(origin))) response.headers.set(k, v);
    return response;
  },
} satisfies ExportedHandler<Env>;

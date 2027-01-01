import { env as testEnv } from 'cloudflare:workers';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import worker, { type Env } from '../workers/api/index';

const ORIGIN = 'https://party.example.com';
const base = testEnv as unknown as Env;
const env: Env = { DB: base.DB, BURST_LIMITER: base.BURST_LIMITER, ALLOWED_ORIGINS: ORIGIN, ENVIRONMENT: 'production', TURNSTILE_SECRET_KEY: 'real-secret' };
const token = (letter: string) => letter.repeat(43);
const verdict = { success: true, hostname: 'party.example.com', action: 'rsvp' };
const siteverify = vi.fn(async () => Response.json(verdict));

beforeEach(() => { siteverify.mockClear(); vi.stubGlobal('fetch', siteverify); });
afterEach(() => vi.unstubAllGlobals());

function call(method: string, path: string, body?: unknown, headers: Record<string, string> = {}, e = env) {
  const request = new Request(`https://api.example.com${path}`, {
    method, headers: { origin: ORIGIN, 'cf-connecting-ip': '203.0.113.5', ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return worker.fetch(request as never, e);
}
const yes = { name: 'Papadopoulos Family', attending: true, guests: 4, message: 'Χρόνια Πολλά!', editToken: token('a'), turnstileToken: 't' };
const bearer = (t: string) => ({ authorization: `Bearer ${t}` });
const count = async () => (await env.DB.prepare('SELECT count(*) n FROM rsvps').first<{ n: number }>())!.n;

it('saves a reply and stores only the hash of the edit token', async () => {
  const response = await call('POST', '/api/rsvp', yes);
  expect(response.status).toBe(201);
  expect(await response.json()).toMatchObject({ rsvp: { name: 'Papadopoulos Family', attending: true, guests: 4 } });
  const row = await env.DB.prepare('SELECT * FROM rsvps').first();
  expect(JSON.stringify(row)).not.toContain(token('a'));
  expect(row!.token_hash).toMatch(/^[0-9a-f]{64}$/);
});

it('counts a retried submission once', async () => {
  await call('POST', '/api/rsvp', yes);
  await call('POST', '/api/rsvp', { ...yes, guests: 5 });
  expect(await count()).toBe(1);
});

it('lets the holder of the token read and change the reply', async () => {
  await call('POST', '/api/rsvp', yes);
  const changed = await call('PUT', '/api/rsvp/mine', { name: 'Papadopoulos', attending: false, guests: 9, message: '' }, bearer(token('a')));
  expect(await changed.json()).toMatchObject({ rsvp: { attending: false, guests: 0 } });
  expect(await (await call('GET', '/api/rsvp/mine', undefined, bearer(token('a')))).json()).toMatchObject({ rsvp: { name: 'Papadopoulos' } });
});

it('gives nothing away without the right token', async () => {
  await call('POST', '/api/rsvp', yes);
  expect((await call('GET', '/api/rsvp/mine')).status).toBe(401);
  expect((await call('GET', '/api/rsvp/mine', undefined, bearer(token('b')))).status).toBe(404);
  expect((await call('PUT', '/api/rsvp/mine', yes, bearer(token('b')))).status).toBe(404);
  for (const path of ['/api/rsvp', '/api/rsvps', '/api/export.csv']) expect((await call('GET', path)).status).toBe(404);
});

it.each([
  ['short name', { name: ' a ' }, 'name'], ['long name', { name: 'x'.repeat(101) }, 'name'], ['no answer', { attending: undefined }, 'attending'],
  ['text answer', { attending: 'yes' }, 'attending'], ['zero guests', { guests: 0 }, 'guests'], ['too many guests', { guests: 21 }, 'guests'],
  ['part of a guest', { guests: 1.5 }, 'guests'], ['long message', { message: 'x'.repeat(501) }, 'message'],
])('refuses %s', async (_, change, field) => {
  const response = await call('POST', '/api/rsvp', { ...yes, ...change });
  expect(response.status).toBe(422);
  expect(((await response.json()) as { fields: object }).fields).toHaveProperty(field);
  expect(await count()).toBe(0);
});

it('answers only the invitation website', async () => {
  expect((await call('POST', '/api/rsvp', yes, { origin: 'https://evil.example' })).status).toBe(403);
  const preflight = await call('OPTIONS', '/api/rsvp');
  expect(preflight.status).toBe(204);
  expect(preflight.headers.get('access-control-allow-origin')).toBe(ORIGIN);
  expect((await call('OPTIONS', '/api/rsvp', undefined, { origin: 'https://evil.example' })).headers.get('access-control-allow-origin')).toBeNull();
});

it('refuses failed, foreign or missing Turnstile checks', async () => {
  expect((await call('POST', '/api/rsvp', { ...yes, turnstileToken: '' })).status).toBe(403);
  for (const bad of [{ success: false }, { ...verdict, hostname: 'evil.example' }, { ...verdict, action: 'login' }]) {
    siteverify.mockResolvedValueOnce(Response.json(bad));
    expect((await call('POST', '/api/rsvp', yes)).status).toBe(403);
  }
  expect(await count()).toBe(0);
});

it('never accepts a Turnstile test key in production', async () => {
  const response = await call('POST', '/api/rsvp', yes, {}, { ...env, TURNSTILE_SECRET_KEY: '1x0000000000000000000000000000000AA' });
  expect(response.status).toBe(503);
});

it('limits submissions per address', async () => {
  const statuses: number[] = [];
  for (let i = 0; i < 16; i++) statuses.push((await call('POST', '/api/rsvp', yes)).status);
  expect(statuses.slice(0, 15).every((s) => s === 201)).toBe(true);
  expect(statuses[15]).toBe(429);
  expect((await call('POST', '/api/rsvp', yes, { 'cf-connecting-ip': '203.0.113.6' })).status).toBe(201);
});

it('tells the TV what to show, without using up the guests\' limit', async () => {
  const closed = { ...env, BURST_LIMITER: { limit: async () => ({ success: false }) } as unknown as RateLimit };
  expect(await (await call('GET', '/api/tv', undefined, {}, closed)).json()).toMatchObject({ scene: 'wishes' });
  expect((await call('PUT', '/api/tv', { scene: 'menu' })).status).toBe(404);
});

it('refuses oversized and non-JSON bodies', async () => {
  expect((await call('POST', '/api/rsvp', { ...yes, junk: 'x'.repeat(9000) })).status).toBe(413);
  expect((await call('POST', '/api/rsvp', yes, { 'content-type': 'text/plain' })).status).toBe(415);
});

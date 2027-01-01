import { env as testEnv } from 'cloudflare:workers';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { afterEach, expect, it, vi } from 'vitest';
import worker, { type AdminRsvp, type Env } from '../workers/admin/index';

const ORIGIN = 'https://admin.example.com';
const base = testEnv as unknown as Env;
const ASSETS = { fetch: async () => new Response('page') } as unknown as Fetcher;
const env: Env = { DB: base.DB, BURST_LIMITER: base.BURST_LIMITER, ASSETS, ADMIN_PASSWORD: 'correct horse battery' };
afterEach(() => vi.unstubAllGlobals());

function call(method: string, path: string, body?: unknown, headers: Record<string, string> = {}, e = env) {
  const request = new Request(`${ORIGIN}${path}`, {
    method, headers: { origin: ORIGIN, 'cf-connecting-ip': '203.0.113.5', ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return worker.fetch(request as never, e);
}
async function signIn() {
  const response = await call('POST', '/api/login', { password: env.ADMIN_PASSWORD });
  const cookie = response.headers.get('set-cookie')!;
  expect(cookie).toMatch(/HttpOnly; Secure; SameSite=Strict/);
  return { cookie: cookie.split(';')[0] };
}
const guest = { name: 'Aunt Eleni', attending: true, guests: 3, message: '=HYPERLINK("http://evil")' };

it('keeps every guest route closed to visitors', async () => {
  const id = crypto.randomUUID();
  for (const [method, path] of [['GET', '/api/rsvps'], ['POST', '/api/rsvps'], ['GET', '/api/export.csv'], ['PUT', `/api/rsvps/${id}`], ['DELETE', `/api/rsvps/${id}`]])
    expect((await call(method, path, method === 'GET' ? undefined : {})).status).toBe(401);
});

it('is locked when nothing is configured, half configured, or the password is weak', async () => {
  for (const change of [{ ADMIN_PASSWORD: undefined }, { ADMIN_PASSWORD: 'short' }, { ACCESS_AUD: 'only-half' }]) {
    const e = { ...env, ...change };
    expect(await (await call('GET', '/api/session', undefined, {}, e)).json()).toEqual({ mode: 'locked', signedIn: false });
    expect((await call('POST', '/api/login', { password: e.ADMIN_PASSWORD ?? '' }, {}, e)).status).toBe(404);
  }
});

it('refuses wrong passwords, then slows guessing down', async () => {
  const statuses: number[] = [];
  for (let i = 0; i < 9; i++) statuses.push((await call('POST', '/api/login', { password: 'nope' })).status);
  expect(statuses).toEqual([...Array(8).fill(401), 429]);
});

it('refuses forged and expired sessions', async () => {
  const { cookie } = await signIn();
  const [name, value] = cookie.split('=');
  const [expires, signature] = value.split('.');
  expect((await call('GET', '/api/rsvps', undefined, { cookie })).status).toBe(200);
  expect((await call('GET', '/api/rsvps', undefined, { cookie: `${name}=${Number(expires) + 9999}.${signature}` })).status).toBe(401);
  vi.useFakeTimers({ now: Date.now() + 13 * 3600_000, toFake: ['Date'] });
  expect((await call('GET', '/api/rsvps', undefined, { cookie })).status).toBe(401);
  vi.useRealTimers();
});

it('adds, edits, protects from overwriting, and deletes', async () => {
  const auth = await signIn();
  const { rsvp } = (await (await call('POST', '/api/rsvps', guest, auth)).json()) as { rsvp: AdminRsvp };
  expect(rsvp).toMatchObject({ name: 'Aunt Eleni', guests: 3, source: 'organizer' });
  await new Promise((r) => setTimeout(r, 5));
  const path = `/api/rsvps/${rsvp.id}`;
  expect((await call('PUT', path, { ...guest, guests: 5, updatedAt: rsvp.updatedAt }, auth)).status).toBe(200);
  expect((await call('PUT', path, { ...guest, guests: 6, updatedAt: rsvp.updatedAt }, auth)).status).toBe(409);
  const { rsvps } = (await (await call('GET', '/api/rsvps', undefined, auth)).json()) as { rsvps: AdminRsvp[] };
  expect(rsvps.map((r) => r.guests)).toEqual([5]);
  expect(rsvps[0]).not.toHaveProperty('token_hash');
  expect((await call('DELETE', path, undefined, auth)).status).toBe(200);
  expect((await call('DELETE', path, undefined, auth)).status).toBe(404);
});

it('lets only organizers change the TV, and only to real screens', async () => {
  expect((await call('PUT', '/api/tv', { scene: 'entrees' })).status).toBe(401);
  const auth = await signIn();
  expect((await call('PUT', '/api/tv', { scene: 'nonsense' }, auth)).status).toBe(422);
  expect(await (await call('PUT', '/api/tv', { scene: 'entrees' }, auth)).json()).toMatchObject({ scene: 'entrees' });
});

it('refuses changes sent from another website', async () => {
  const auth = await signIn();
  expect((await call('POST', '/api/rsvps', guest, { ...auth, origin: 'https://evil.example' })).status).toBe(403);
});

it('exports CSV that spreadsheets cannot run', async () => {
  const auth = await signIn();
  await call('POST', '/api/rsvps', guest, auth);
  const response = await call('GET', '/api/export.csv', undefined, auth);
  const bytes = new Uint8Array(await response.arrayBuffer());
  expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  expect(new TextDecoder().decode(bytes)).toContain(`"'=HYPERLINK(""http://evil"")"`);
});

it('trusts only Cloudflare Access tokens signed for this dashboard', async () => {
  const good = await generateKeyPair('RS256');
  const other = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(good.publicKey)), kid: 'k1', alg: 'RS256' };
  vi.stubGlobal('fetch', async () => Response.json({ keys: [jwk] }));
  const e: Env = { ...env, ACCESS_TEAM_DOMAIN: 'family.cloudflareaccess.com', ACCESS_AUD: 'this-app' };
  const sign = (key: CryptoKey, aud: string) => new SignJWT({}).setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setIssuer('https://family.cloudflareaccess.com').setAudience(aud).setExpirationTime('5m').sign(key);
  const status = async (jwt?: string) => (await call('GET', '/api/rsvps', undefined, jwt ? { 'cf-access-jwt-assertion': jwt } : {}, e)).status;
  expect(await status(await sign(good.privateKey, 'this-app'))).toBe(200);
  expect(await status(await sign(good.privateKey, 'another-app'))).toBe(401);
  expect(await status(await sign(other.privateKey, 'this-app'))).toBe(401);
  expect(await status()).toBe(401);
  expect((await call('GET', '/', undefined, {}, e)).status).toBe(403);
  expect((await call('POST', '/api/login', { password: env.ADMIN_PASSWORD }, {}, e)).status).toBe(404);
});

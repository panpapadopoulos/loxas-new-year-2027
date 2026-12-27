/**
 * Who may use the dashboard. Fails closed: with nothing configured, nobody gets in.
 *
 *  1. Cloudflare Access (preferred): set ACCESS_TEAM_DOMAIN and ACCESS_AUD.
 *  2. A shared password: set the ADMIN_PASSWORD secret. Ignored once Access is set.
 */
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { hmac, safeEqual } from '../shared/crypto';
import { HttpError } from '../shared/http';
import type { Env } from './index';

export type AuthMode = 'access' | 'password' | 'locked';

const COOKIE = '__Host-organizer';
const SESSION_SECONDS = 12 * 3600;
const MIN_PASSWORD = 12;

export function authMode(env: Env): AuthMode {
  if (env.ACCESS_TEAM_DOMAIN || env.ACCESS_AUD) return env.ACCESS_TEAM_DOMAIN && env.ACCESS_AUD ? 'access' : 'locked';
  return (env.ADMIN_PASSWORD?.length ?? 0) >= MIN_PASSWORD ? 'password' : 'locked';
}

let keys: { issuer: string; set: ReturnType<typeof createRemoteJWKSet> } | undefined;

async function hasAccessToken(request: Request, env: Env): Promise<boolean> {
  const token = request.headers.get('cf-access-jwt-assertion');
  if (!token) return false;
  const issuer = `https://${env.ACCESS_TEAM_DOMAIN!.replace(/^https:\/\//, '').replace(/\/$/, '')}`;
  if (keys?.issuer !== issuer) keys = { issuer, set: createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`)) };
  try {
    await jwtVerify(token, keys.set, { issuer, audience: env.ACCESS_AUD!, algorithms: ['RS256'] });
    return true;
  } catch (error) {
    console.warn('Access token rejected', String(error));
    return false;
  }
}

/** Signed with the password itself, so changing the password signs everyone out. */
const sign = (env: Env, expires: string) => hmac(env.ADMIN_PASSWORD!, `organizer-session:${expires}`);

async function hasSession(request: Request, env: Env): Promise<boolean> {
  const cookie = request.headers.get('cookie')?.split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`));
  const [expires, signature] = cookie?.slice(COOKIE.length + 1).split('.') ?? [];
  if (!expires || !signature || !/^\d+$/.test(expires) || Number(expires) * 1000 <= Date.now()) return false;
  return safeEqual(signature, await sign(env, expires));
}

export async function isOrganizer(request: Request, env: Env): Promise<boolean> {
  const mode = authMode(env);
  if (mode === 'access') return hasAccessToken(request, env);
  if (mode === 'password') return hasSession(request, env);
  return false;
}

export async function login(password: unknown, env: Env): Promise<string> {
  if (authMode(env) !== 'password') throw new HttpError(404, 'no_route', 'Not found.');
  if (typeof password !== 'string' || !(await safeEqual(password, env.ADMIN_PASSWORD!)))
    throw new HttpError(401, 'wrong_password', 'That password is not right.');
  const expires = String(Math.floor(Date.now() / 1000) + SESSION_SECONDS);
  return `${COOKIE}=${expires}.${await sign(env, expires)}; Path=/; Max-Age=${SESSION_SECONDS}; HttpOnly; Secure; SameSite=Strict`;
}

export const clearedCookie = `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;

import { hmac } from './crypto';
import { HttpError } from './http';

export const clientIp = (request: Request) => request.headers.get('cf-connecting-ip') ?? 'unknown';

const tooMany = (seconds: number) =>
  new HttpError(429, 'rate_limited', 'That was a lot of tries in a row. Please wait a little and try again.', undefined, {
    'retry-after': String(seconds),
  });

/** Cheap burst limit at the edge. It costs no database work, so it goes first. */
export async function limitBurst(limiter: RateLimit, request: Request): Promise<void> {
  const { success } = await limiter.limit({ key: clientIp(request) });
  if (!success) throw tooMany(60);
}

/** Exact limit over a longer window, counted in D1. */
export async function limitWindow(
  db: D1Database, secret: string, request: Request, scope: string, max: number, windowSeconds: number,
): Promise<void> {
  const now = Math.floor(Date.now() / 1000);
  const slot = Math.floor(now / windowSeconds);
  const expires = (slot + 1) * windowSeconds;
  const key = await hmac(secret, `${scope}:${slot}:${clientIp(request)}`);
  const [, counted] = await db.batch<{ hits: number }>([
    db.prepare('DELETE FROM rate_limits WHERE expires_at <= ?').bind(now),
    db
      .prepare(
        `INSERT INTO rate_limits (key, hits, expires_at) VALUES (?, 1, ?)
         ON CONFLICT (key) DO UPDATE SET hits = hits + 1 RETURNING hits`,
      )
      .bind(key, expires),
  ]);
  if ((counted.results[0]?.hits ?? 1) > max) throw tooMany(expires - now);
}

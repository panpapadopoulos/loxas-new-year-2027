import { clientIp } from '../shared/rate-limit';
import { HttpError } from '../shared/http';
import { allowedOrigins, type Env } from './index';

interface SiteVerify {
  success: boolean;
  hostname?: string;
  action?: string;
  'error-codes'?: string[];
}

/** Cloudflare's published test secrets accept anything, so they must never work in production. */
const isTestSecret = (secret: string) => /^[123]x0{10,}/.test(secret);

export async function verifyTurnstile(token: unknown, request: Request, env: Env): Promise<void> {
  const secret = env.TURNSTILE_SECRET_KEY;
  const testing = env.ENVIRONMENT === 'development' && isTestSecret(secret ?? '');
  if (!secret || (isTestSecret(secret) && !testing)) {
    console.error('TURNSTILE_SECRET_KEY is missing or is a test key.');
    throw new HttpError(503, 'not_configured', 'Replies are not available right now. Please contact us directly.');
  }
  const failed = new HttpError(403, 'challenge_failed', 'The security check did not go through. Please try again.');
  if (typeof token !== 'string' || !token || token.length > 2048) throw failed;

  let result: SiteVerify;
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ secret, response: token, remoteip: clientIp(request) }),
      signal: AbortSignal.timeout(8000),
    });
    result = await response.json<SiteVerify>();
  } catch (error) {
    console.error('Turnstile unreachable', String(error));
    throw new HttpError(503, 'challenge_unavailable', 'The security check is unavailable. Please try again in a minute.');
  }
  if (!result.success) {
    console.warn('Turnstile rejected', result['error-codes']);
    throw failed;
  }
  // A token solved on another site, or for another form, is not good here.
  if (!testing) {
    const hosts = allowedOrigins(env).map((o) => new URL(o).hostname);
    if (result.action !== 'rsvp' || !result.hostname || !hosts.includes(result.hostname)) throw failed;
  }
}

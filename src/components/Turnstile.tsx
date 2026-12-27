import { useEffect, useRef } from 'react';
import { TURNSTILE_SITE_KEY } from '../api';

interface TurnstileApi {
  render(el: HTMLElement, options: Record<string, unknown>): string;
  reset(id: string): void;
  remove(id: string): void;
}
declare global {
  interface Window { turnstile?: TurnstileApi }
}

let loading: Promise<TurnstileApi> | null = null;
function loadTurnstile(): Promise<TurnstileApi> {
  loading ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('Turnstile did not start')));
    script.onerror = () => reject(new Error('Turnstile was blocked'));
    document.head.append(script);
  }).catch((error) => {
    loading = null;
    throw error;
  });
  return loading;
}

/** Change `attempt` to ask for a fresh token: each one works only once. */
export function Turnstile({ attempt, onToken, onFail }: { attempt: number; onToken: (t: string) => void; onFail: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const callbacks = useRef({ onToken, onFail });
  callbacks.current = { onToken, onFail };

  useEffect(() => {
    let id: string | undefined;
    let gone = false;
    const start = () =>
      loadTurnstile()
        .then((api) => {
          if (gone || !box.current) return;
          id = api.render(box.current, {
            sitekey: TURNSTILE_SITE_KEY,
            action: 'rsvp',
            theme: 'light',
            size: 'flexible',
            appearance: 'interaction-only',
            callback: (t: string) => callbacks.current.onToken(t),
            'expired-callback': () => callbacks.current.onToken(''),
            'error-callback': () => { callbacks.current.onFail(); return true; },
          });
        })
        .catch(() => !gone && callbacks.current.onFail());

    // Third-party code loads only once the guest gets near the form.
    const seen = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { seen.disconnect(); void start(); }
    }, { rootMargin: '600px' });
    seen.observe(box.current!);
    return () => {
      gone = true;
      seen.disconnect();
      if (id) window.turnstile?.remove(id);
    };
  }, [attempt]);

  return <div ref={box} className="turnstile" />;
}

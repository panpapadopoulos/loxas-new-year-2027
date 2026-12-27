import { afterEach, expect, it, vi } from 'vitest';
import worker from '../workers/site/index';

const env = { PATH: '/newyear', UPSTREAM: 'https://pages.example/repo' };
const get = (path: string, init?: RequestInit) => worker.fetch(new Request(`https://family.example${path}`, init) as never, env);
afterEach(() => vi.unstubAllGlobals());

it('serves the invitation under its path and nothing else', async () => {
  const upstream = vi.fn(async (_url: string, _init?: RequestInit) => new Response('page'));
  vi.stubGlobal('fetch', upstream);
  const redirect = await get('/newyear?v=2');
  expect([redirect.status, redirect.headers.get('location')]).toEqual([301, 'https://family.example/newyear/?v=2']);
  expect(await (await get('/newyear/assets/a.js', { headers: { cookie: 'private=1' } })).text()).toBe('page');
  expect(upstream).toHaveBeenCalledWith('https://pages.example/repo/assets/a.js', { method: 'GET', redirect: 'manual' });
  expect((await get('/newyearly')).status).toBe(404);
  expect((await get('/newyear/', { method: 'POST' })).status).toBe(405);
  expect(upstream).toHaveBeenCalledTimes(1);
});

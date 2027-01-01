import { applyD1Migrations, type D1Migration } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { beforeEach } from 'vitest';

const e = env as unknown as { DB: D1Database; TEST_MIGRATIONS: D1Migration[] };
beforeEach(async () => {
  await applyD1Migrations(e.DB, e.TEST_MIGRATIONS);
  await e.DB.batch([e.DB.prepare('DELETE FROM rsvps'), e.DB.prepare('DELETE FROM rate_limits'),
    e.DB.prepare("UPDATE tv_screen SET scene = 'wishes'")]);
});

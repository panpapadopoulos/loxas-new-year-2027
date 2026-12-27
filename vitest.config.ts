import path from 'node:path';
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

const migrations = await readD1Migrations(path.join(import.meta.dirname, 'workers/migrations'));

/** Both Workers are tested inside Cloudflare's own runtime with a real, throwaway D1 database. */
export default defineConfig({
  plugins: [
    cloudflareTest({
      miniflare: {
        compatibilityDate: '2026-12-01',
        d1Databases: ['DB'],
        ratelimits: { BURST_LIMITER: { namespace_id: '1', simple: { limit: 1000, period: 60 } } },
        bindings: { TEST_MIGRATIONS: migrations },
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'], setupFiles: ['tests/setup.ts'] },
});

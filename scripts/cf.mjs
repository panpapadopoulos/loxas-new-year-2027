/**
 * Runs Wrangler with a Cloudflare sign-in kept only for this project, so it never
 * uses (or signs out) another account on this computer.
 * Usage: npm run cf -- login     npm run cf -- whoami
 */
import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const env = { ...process.env, XDG_CONFIG_HOME: path.join(homedir(), '.config', 'loxas-cloudflare') };
// A token in the environment would silently win over the project's own sign-in.
for (const name of ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_API_KEY', 'CLOUDFLARE_EMAIL', 'CLOUDFLARE_ACCOUNT_ID', 'CF_API_TOKEN', 'CF_ACCOUNT_ID']) delete env[name];
const wrangler = fileURLToPath(new URL('../node_modules/wrangler/bin/wrangler.js', import.meta.url));
process.exit(spawnSync(process.execPath, [wrangler, ...process.argv.slice(2)], { stdio: 'inherit', env }).status ?? 1);

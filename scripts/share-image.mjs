/**
 * Makes public/share.png, the 1200×630 card seen in Messenger, Viber and WhatsApp.
 * Uses the wording in party.config.ts and the house drawing. Needs Chrome or Edge.
 * Run: npm run art
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { party } from '../config/party.config.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const browser = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
].find((p) => p && existsSync(p));
if (!browser) throw new Error('Chrome or Edge was not found. Set CHROME_PATH to its location.');

const font = (subset) => pathToFileURL(path.join(root, `node_modules/@fontsource-variable/noto-serif-display/files/noto-serif-display-${subset}-wght-normal.woff2`));
const read = (file) => readFileSync(path.join(root, file), 'utf8');
const { heroGreeting, heroTitle, heroSubtitle } = party.wording;
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Display; src: url("${font('latin')}"); font-weight: 100 900; }
@font-face { font-family: Display; src: url("${font('greek')}"); font-weight: 100 900; unicode-range: U+370-3FF; }
:root { --midnight: #0d1830; --gold: #dcbf86; }
body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: var(--midnight); color: #f7f1e5; text-align: center; font-family: Display; }
p { margin: 0; color: var(--gold); font-size: 34px; } .greeting { padding-top: 30px; }
h1 { margin: 4px 0 8px; font-weight: 420; font-size: 71px; line-height: 1.08; letter-spacing: -0.8px; }
.house { width: 855px; margin: 6px auto 0; }
${read('src/art/house.css')}
</style><p class="greeting">${heroGreeting}</p><h1>${heroTitle.join('<br>')}</h1><p>${heroSubtitle}</p><div class="house">${read('src/art/house.svg')}</div>`;

const work = mkdtempSync(path.join(tmpdir(), 'share-image-'));
const output = path.join(root, 'public/share.png');
try {
  writeFileSync(path.join(work, 'card.html'), html);
  execFileSync(browser, [
    '--headless=new', `--user-data-dir=${path.join(work, 'profile')}`, '--hide-scrollbars', '--allow-file-access-from-files',
    '--window-size=1200,630', '--virtual-time-budget=3000', `--screenshot=${output}`, pathToFileURL(path.join(work, 'card.html')).href,
  ], { stdio: 'ignore', timeout: 60_000 });
} finally {
  rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
console.log(`public/share.png: ${Math.round(statSync(output).size / 1024)} KB`);

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { party } from './config/party.config';
import { checkConfig, whenLine } from './config/schema';

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Fills index.html from party.config.ts, so shared links show the right card without running any script. */
function shareTags(siteUrl: string, apiUrl: string): Plugin {
  // Messaging apps remember pictures by address, so a changed picture gets a new one.
  const version = createHash('sha256').update(readFileSync(`public/${party.images.share}`)).digest('hex').slice(0, 8);
  const image = `${siteUrl}/${party.images.share}?v=${version}`;
  const { title, imageAlt } = party.sharing;
  const when = whenLine(party);
  const description = when ? `${when}. ${party.sharing.description}` : party.sharing.description;
  const values: Record<string, string> = { title, description, imageAlt, image, url: `${siteUrl}/`, icon: party.images.icon };
  return {
    name: 'share-tags',
    transformIndexHtml(html) {
      const filled = html.replace(/\{\{(\w+)\}\}/g, (_, key: string) => escape(values[key]));
      return apiUrl ? filled.replace('</head>', `  <link rel="preconnect" href="${escape(new URL(apiUrl).origin)}" crossorigin />\n  </head>`) : filled;
    },
  };
}

export default defineConfig(({ mode, command }) => {
  const problems = checkConfig(party);
  if (problems.length) throw new Error(`Please fix config/party.config.ts:\n - ${problems.join('\n - ')}`);

  const env = { ...loadEnv(mode, process.cwd(), ['VITE_', 'SITE_', 'BASE_']), ...process.env };
  const siteUrl = (env.SITE_URL ?? 'http://localhost:5173').replace(/\/$/, '');
  return {
    // BASE_PATH "." makes file paths relative, so one build works at any address.
    base: command === 'build' ? `${(env.BASE_PATH ?? '').replace(/\/$/, '')}/` : '/',
    plugins: [react(), shareTags(siteUrl, env.VITE_API_URL ?? '')],
    build: {
      outDir: 'dist/site',
      emptyOutDir: true,
      // The Fire TV's browser can be a few years behind.
      target: 'chrome87',
      rolldownOptions: { input: ['index.html', 'tv/index.html'] },
    },
    server: { port: 5173, strictPort: true },
    preview: { port: 4173, strictPort: true },
  };
});

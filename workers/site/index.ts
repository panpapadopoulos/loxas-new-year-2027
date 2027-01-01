/**
 * Shows the GitHub Pages invitation at panagiotispapadopoulos.com/newyear.
 * Its routes cover only that path, so the rest of the domain is untouched.
 */
interface Env {
  PATH: string;
  UPSTREAM: string;
}

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    // The page's files are relative to it, so it must be read with a trailing slash.
    if (url.pathname === env.PATH) return Response.redirect(`${url.origin}${env.PATH}/${url.search}`, 301);
    if (!url.pathname.startsWith(`${env.PATH}/`)) return new Response('Not found', { status: 404 });
    if (request.method !== 'GET' && request.method !== 'HEAD')
      return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });

    // Visitors' cookies for the rest of the domain are not passed on.
    const upstream = await fetch(env.UPSTREAM + url.pathname.slice(env.PATH.length) + url.search, { method: request.method, redirect: 'manual' });
    // GitHub redirects a folder to its trailing slash; do the same at this address.
    if (upstream.status === 301 && !url.pathname.endsWith('/')) return Response.redirect(`${url.origin}${url.pathname}/${url.search}`, 301);
    if (upstream.status >= 300 && upstream.status < 400) return new Response('Not found', { status: 404 });
    const response = new Response(upstream.body, upstream);
    // Built files carry a hash in their name; everything else must update soon after a publish.
    const hashed = upstream.ok && url.pathname.startsWith(`${env.PATH}/assets/`);
    response.headers.set('cache-control', hashed ? 'public, max-age=31536000, immutable' : 'public, max-age=300');
    response.headers.set('x-robots-tag', 'noindex, nofollow');
    response.headers.set('x-content-type-options', 'nosniff');
    return response;
  },
} satisfies ExportedHandler<Env>;

/**
 * Serves the exported web build with no dependencies and no Expo CLI.
 *
 *   npm run serve:web            # http://localhost:3000
 *   PORT=8080 npm run serve:web
 *
 * `expo export -p web` with static output writes one HTML file per route
 * (/messages -> messages.html, /host -> host/index.html), so a plain static
 * server returns 404 for every URL a user actually types. This resolves those
 * the way a production host would.
 */

import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';

const ROOT = resolve(process.cwd(), 'dist');
const PORT = Number(process.env.PORT ?? 3000);

/**
 * firebase.json's rewrites to a page (not to a function), with Hosting's
 * single-segment `*` glob, so this server 404s exactly where Hosting would.
 */
const REWRITES = JSON.parse(await readFile(resolve(process.cwd(), 'firebase.json'), 'utf8'))
  .hosting.rewrites.filter((rule) => typeof rule.destination === 'string')
  .map((rule) => ({
    pattern: new RegExp(
      `^${rule.source
        .split('*')
        .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
        .join('[^/]+')}$`,
    ),
    destination: rule.destination,
  }));

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.map': 'application/json; charset=utf-8',
};

async function findFile(pathname) {
  // Strip the leading slash and normalize away any ../ before joining, so a
  // crafted URL cannot escape the dist directory.
  const relative = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, '');
  const base = join(ROOT, relative);

  if (!base.startsWith(ROOT)) return null;

  const candidates =
    extname(base) === ''
      ? [join(base, 'index.html'), `${base}.html`, base]
      : [base];

  for (const candidate of candidates) {
    try {
      const stats = await stat(candidate);
      if (stats.isFile()) return candidate;
    } catch {
      // Try the next candidate.
    }
  }

  return null;
}

const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url ?? '/', `http://${request.headers.host}`);

  let file = await findFile(pathname === '/' ? '/index.html' : pathname);
  let status = 200;

  // Then firebase.json's page rewrites, as Hosting applies them: exact files
  // first, so a dynamic route's link opened in a fresh tab finds its page.
  if (!file) {
    const rewrite = REWRITES.find(({ pattern }) => pattern.test(pathname));
    if (rewrite) file = await findFile(rewrite.destination);
  }

  if (!file) {
    file = await findFile('/+not-found.html');
    status = 404;
  }

  if (!file) {
    response.writeHead(404, { 'content-type': 'text/plain' });
    response.end('Not found. Run: npx expo export -p web');
    return;
  }

  response.writeHead(status, {
    'content-type': CONTENT_TYPES[extname(file)] ?? 'application/octet-stream',
    // Hashed asset filenames can be cached hard; HTML must not be.
    'cache-control': file.includes('/_expo/static/')
      ? 'public, max-age=31536000, immutable'
      : 'no-cache',
  });

  createReadStream(file).pipe(response);
});

server.listen(PORT, () => {
  console.log(`The Space Fix is being served from dist/`);
  console.log(`  http://localhost:${PORT}`);
});

import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { createGateway } from './gateway.ts';
import { GATEWAY_PREFIX } from '../src/tools/postman/routes.ts';

const shellFiles = new Set([
  'index.html', 'sw.js', 'downloads.json', 'version.json', 'manifest.webmanifest',
  'icon-192.png', 'icon-512.png', 'JOSE-LICENSE.txt', 'robots.txt', 'sitemap.xml',
  'Torin_Favicon.svg', 'Torin_Favicon_Round.svg', 'Torin_Logo_Ngang.svg', 'Torin_Logo_Ngang_Nen_Toi.svg',
  'MANTINE-LICENSE.txt', 'LUCIDE-LICENSE.txt', 'BE-VIETNAM-PRO-LICENSE.txt',
  'PECULIAR-X509-LICENSE.txt', 'REFLECT-METADATA-LICENSE.txt',
  'OUI-DATA-LICENSE.txt', 'NOBLE-HASHES-LICENSE.txt', 'CRONER-LICENSE.txt', 'CRONSTRUE-LICENSE.txt', 'YAML-LICENSE.txt', 'PAPAPARSE-LICENSE.txt', 'SQL-FORMATTER-LICENSE.txt', 'ENTITIES-LICENSE.txt', 'UQR-LICENSE.txt', 'JSDIFF-LICENSE.txt', 'NODE-FORGE-LICENSE.txt',
]);
// Prerendered pages: `/`, `/vi/`, `/jwt/`, `/vi/cheat-sheets/docker/` (see scripts/prerender.ts).
const page = /^(?:vi\/)?(?:[a-z][a-z0-9-]*\/){0,2}$/;
const pageWithoutSlash = /^(?:vi|(?:vi\/)?[a-z][a-z0-9-]*(?:\/[a-z][a-z0-9-]*)?)$/;
const asset = /^assets\/[a-zA-Z0-9_.-]+\.(?:js|css|png|webp|woff2?)$/;
const download = /^downloads\/[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\.(?:zip|exe|AppImage|dmg|txt)$/;
const content: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json', '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.zip': 'application/zip',
};

const compressible = new Set(['.html', '.js', '.css', '.json', '.svg', '.xml', '.txt', '.webmanifest']);

/** Encodings the client accepts, from `Accept-Encoding` (a q of 0 means refused). */
function acceptedEncodings(header: string | string[] | undefined) {
  const accepted = new Set<string>();
  for (const part of String(header ?? '').toLowerCase().split(',')) {
    const [name, ...params] = part.trim().split(';');
    const q = params.map((param) => param.trim()).find((param) => param.startsWith('q='));
    if (name && !(q && Number(q.slice(2)) === 0)) accepted.add(name);
  }
  return accepted;
}

/** A precompressed copy (`scripts/compress.mjs`) the client accepts, if one exists. */
async function precompressed(file: string, header: string | string[] | undefined) {
  if (!compressible.has(extname(file))) return undefined;
  const accepted = acceptedEncodings(header);
  for (const [encoding, suffix] of [['br', '.br'], ['gzip', '.gz']] as const) {
    if (!accepted.has(encoding)) continue;
    try {
      const details = await stat(file + suffix);
      if (details.isFile()) return { encoding, file: file + suffix, size: details.size };
    } catch { /* No copy for this encoding. */ }
  }
  return undefined;
}

async function isFile(file: string) {
  try {
    return (await stat(file)).isFile();
  } catch {
    return false;
  }
}

export function createStaticServer(root = resolve('dist'), gateway?: { origin: string; upstreamFetch?: typeof fetch }) {
  const relay = gateway && createGateway(gateway.origin, gateway.upstreamFetch);
  return createServer(async (request, response) => {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; worker-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self' https://api.github.com https://api.postman.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    if (request.headers.authorization || request.headers['transfer-encoding'] ||
        (request.headers['content-length'] && request.headers['content-length'] !== '0')) {
      response.writeHead(400).end();
      return;
    }
    if (relay && request.method === 'GET' && request.url?.startsWith(GATEWAY_PREFIX + '/')) {
      return relay(request, response);
    }
    if (request.headers['x-api-key']) {
      response.writeHead(400).end();
      return;
    }

    let url: URL;
    try {
      url = new URL(request.url ?? '/', 'http://localhost');
    } catch {
      response.writeHead(400).end();
      return;
    }
    const requested = url.pathname.slice(1);
    // Query strings are refused as before: tool options live in the fragment, never on the server.
    if (url.search || request.url?.includes('?')) {
      response.writeHead(404).end();
      return;
    }
    if (pageWithoutSlash.test(requested) && await isFile(resolve(root, requested, 'index.html'))) {
      response.writeHead(301, { Location: '/' + requested + '/' }).end();
      return;
    }
    const path = page.test(requested) ? requested + 'index.html' : requested;
    if (!shellFiles.has(path) && !asset.test(path) && !download.test(path) && !page.test(requested)) {
      response.writeHead(404).end();
      return;
    }

    const file = resolve(root, path);
    try {
      const details = await stat(file);
      if (!details.isFile()) {
        response.writeHead(404).end();
        return;
      }
      response.setHeader('Content-Type', content[extname(file)] ?? 'application/octet-stream');
      response.setHeader('Cache-Control', path === 'version.json'
        ? 'no-store'
        : asset.test(path) ? 'public, max-age=31536000, immutable' : 'no-cache');
      const encoded = await precompressed(file, request.headers['accept-encoding']);
      if (compressible.has(extname(file))) response.setHeader('Vary', 'Accept-Encoding');
      if (encoded) response.setHeader('Content-Encoding', encoded.encoding);
      response.setHeader('Content-Length', encoded?.size ?? details.size);
      if (request.method === 'HEAD') response.end();
      else createReadStream(encoded?.file ?? file).on('error', () => response.destroy()).pipe(response);
    } catch {
      response.writeHead(404).end();
    }
  });
}

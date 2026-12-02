// Writes `<file>.br` and `<file>.gz` next to each compressible file in dist/ for the web server (server/static.ts).
// The Docker image runs this after `npm run build`; the desktop app does not, so its bundle stays small.
import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { brotliCompress, constants, gzip } from 'node:zlib';

const root = new URL('../dist/', import.meta.url);
const compressible = /\.(?:html|js|css|json|svg|xml|txt|webmanifest)$/;
const brotli = promisify(brotliCompress);
const gz = promisify(gzip);
let before = 0;
let after = 0;
for (const file of (await readdir(root, { recursive: true })).map((name) => name.split('\\').join('/'))) {
  if (!compressible.test(file) || file.startsWith('downloads/')) continue;
  const url = new URL(file, root);
  if (!(await stat(url)).isFile()) continue;
  const source = await readFile(url);
  if (source.length < 1024) continue;
  const [br, gzipped] = await Promise.all([
    brotli(source, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: source.length } }),
    gz(source, { level: 9 }),
  ]);
  // Keep only encodings that actually save bytes; the server falls back to the plain file.
  if (br.length < source.length) await writeFile(new URL(file + '.br', root), br);
  if (gzipped.length < source.length) await writeFile(new URL(file + '.gz', root), gzipped);
  before += source.length;
  after += Math.min(br.length, source.length);
}
console.log(`Compressed ${(before / 1048576).toFixed(1)} MB of text to ${(after / 1048576).toFixed(1)} MB (brotli)`);

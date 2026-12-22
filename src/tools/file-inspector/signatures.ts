import { ascii } from '../../shared/image/metadata.ts';

type Known = readonly [name: string, mime: string, extensions: string];
const starts: readonly (readonly [hex: string, known: Known, at?: number])[] = [
  ['89504e470d0a1a0a', ['PNG image', 'image/png', 'png']], ['ffd8ff', ['JPEG image', 'image/jpeg', 'jpg jpeg jpe jfif']], ['474946383761', ['GIF image', 'image/gif', 'gif']], ['474946383961', ['GIF image', 'image/gif', 'gif']],
  ['424d', ['BMP image', 'image/bmp', 'bmp']], ['00000100', ['Icon', 'image/x-icon', 'ico']], ['49492a00', ['TIFF image', 'image/tiff', 'tif tiff dng nef cr2 arw']], ['4d4d002a', ['TIFF image', 'image/tiff', 'tif tiff dng nef']], ['38425053', ['Photoshop document', 'image/vnd.adobe.photoshop', 'psd']],
  ['255044462d', ['PDF document', 'application/pdf', 'pdf ai']], ['25215053', ['PostScript', 'application/postscript', 'ps eps']], ['7b5c727466', ['Rich text', 'application/rtf', 'rtf']], ['d0cf11e0a1b11ae1', ['Old Microsoft Office file', 'application/x-ole-storage', 'doc xls ppt msi msg']],
  ['1f8b', ['Gzip archive', 'application/gzip', 'gz tgz']], ['377abcaf271c', ['7-Zip archive', 'application/x-7z-compressed', '7z']], ['526172211a07', ['RAR archive', 'application/vnd.rar', 'rar']], ['425a68', ['Bzip2 archive', 'application/x-bzip2', 'bz2']], ['fd377a585a00', ['XZ archive', 'application/x-xz', 'xz']], ['28b52ffd', ['Zstandard archive', 'application/zstd', 'zst']], ['7573746172', ['Tar archive', 'application/x-tar', 'tar'], 257],
  ['494433', ['MP3 audio', 'audio/mpeg', 'mp3']], ['fffb', ['MP3 audio', 'audio/mpeg', 'mp3']], ['fff3', ['MP3 audio', 'audio/mpeg', 'mp3']], ['fff1', ['AAC audio', 'audio/aac', 'aac']], ['664c6143', ['FLAC audio', 'audio/flac', 'flac']], ['4f676753', ['Ogg audio or video', 'application/ogg', 'ogg oga ogv opus']], ['4d546864', ['MIDI music', 'audio/midi', 'mid midi']],
  ['1a45dfa3', ['Matroska / WebM video', 'video/webm', 'webm mkv mka']], ['464c5601', ['Flash video', 'video/x-flv', 'flv']],
  ['774f4646', ['WOFF font', 'font/woff', 'woff']], ['774f4632', ['WOFF2 font', 'font/woff2', 'woff2']], ['0001000000', ['TrueType font', 'font/ttf', 'ttf']], ['4f54544f', ['OpenType font', 'font/otf', 'otf']],
  ['4d5a', ['Windows program', 'application/vnd.microsoft.portable-executable', 'exe dll sys scr']], ['7f454c46', ['Linux program', 'application/x-elf', 'elf so bin o']], ['cffaedfe', ['macOS program', 'application/x-mach-binary', 'macho dylib']], ['cafebabe', ['Java class or macOS program', 'application/java-vm', 'class']], ['0061736d', ['WebAssembly', 'application/wasm', 'wasm']], ['53514c69746520666f726d6174203300', ['SQLite database', 'application/vnd.sqlite3', 'sqlite sqlite3 db']],
];
const hexAt = (bytes: Uint8Array, at: number, length: number) => Array.from(bytes.subarray(at, at + length), (byte) => byte.toString(16).padStart(2, '0')).join('');

/** What a file really is, from its first bytes. `head` should hold 4 KB or more. */
export function detectType(head: Uint8Array): Known | undefined {
  const box = ascii(head, 4, 4) === 'ftyp' ? ascii(head, 8, 4) : '';
  if (box) return /^avi[fs]$/.test(box) ? ['AVIF image', 'image/avif', 'avif'] : /^(hei|mif1|msf1)/.test(box) ? ['HEIC image', 'image/heic', 'heic heif'] : box === 'qt  ' ? ['QuickTime video', 'video/quicktime', 'mov'] : /^M4A/.test(box) ? ['M4A audio', 'audio/mp4', 'm4a'] : ['MP4 video', 'video/mp4', 'mp4 m4v m4a mov 3gp'];
  if (ascii(head, 0, 4) === 'RIFF') { const form = ascii(head, 8, 4); return form === 'WEBP' ? ['WebP image', 'image/webp', 'webp'] : form === 'WAVE' ? ['WAV audio', 'audio/wav', 'wav'] : form === 'AVI ' ? ['AVI video', 'video/x-msvideo', 'avi'] : ['RIFF file', 'application/octet-stream', '']; }
  if (hexAt(head, 0, 4) === '504b0304' || hexAt(head, 0, 4) === '504b0506') {
    const names = ascii(head, 0, 4096);
    if (names.includes('word/')) return ['Word document', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'docx docm'];
    if (names.includes('xl/')) return ['Excel workbook', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'xlsx xlsm'];
    if (names.includes('ppt/')) return ['PowerPoint presentation', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'pptx pptm'];
    if (names.includes('application/epub+zip')) return ['EPUB book', 'application/epub+zip', 'epub'];
    if (names.includes('application/vnd.oasis.opendocument')) return ['OpenDocument file', 'application/vnd.oasis.opendocument', 'odt ods odp odg'];
    if (names.includes('AndroidManifest.xml')) return ['Android app', 'application/vnd.android.package-archive', 'apk'];
    return ['ZIP archive', 'application/zip', 'zip jar apk docx xlsx pptx cbz whl nupkg ipa vsix'];
  }
  for (const [hex, known, at = 0] of starts) if (hexAt(head, at, hex.length / 2) === hex) return known;
  let text: string;
  // The last character may be cut in half, so the end of the sample is not judged.
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(head, { stream: true }); } catch { return; }
  if (!text || /[\0-\x08\x0e-\x1a\x1c-\x1f]/.test(text)) return;
  const start = text.trimStart().toLowerCase();
  if (/^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)?(<!doctype svg[^>]*>\s*)?<svg/.test(start)) return ['SVG image', 'image/svg+xml', 'svg'];
  if (/^<!doctype html|^<html/.test(start)) return ['HTML page', 'text/html', 'html htm'];
  if (start.startsWith('<?xml')) return ['XML document', 'application/xml', 'xml xsd xsl plist rss svg xhtml'];
  if (start.startsWith('-----begin ')) return ['PEM key or certificate', 'application/x-pem-file', 'pem crt cer key csr pub'];
  return ['Text', 'text/plain', ''];
}

/** Reads and removes metadata (EXIF, GPS, XMP, comments) in JPEG, PNG and WebP files without touching the picture itself. */
type Kind = 'jpeg' | 'png' | 'webp';
export function pictureKind(bytes: Uint8Array): Kind | undefined {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'jpeg';
  if (bytes[0] === 0x89 && ascii(bytes, 1, 3) === 'PNG') return 'png';
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return 'webp';
}
export function ascii(bytes: Uint8Array, at: number, length: number) {
  let text = '';
  for (let index = at; index < Math.min(bytes.length, at + length); index++) text += String.fromCharCode(bytes[index]);
  return text;
}
type Part = { name: string; start: number; end: number; data: Uint8Array };
/** JPEG segments up to the picture data, or the chunks of a PNG or WebP. */
function* parts(bytes: Uint8Array, kind: Kind): Generator<Part> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  if (kind === 'jpeg') {
    for (let at = 2; at + 4 <= bytes.length;) {
      if (bytes[at] !== 0xff) return;
      const marker = bytes[at + 1];
      if (marker === 0xff) { at++; continue; }
      if (marker === 0xda || marker === 0xd9) return;
      const end = at + 2 + view.getUint16(at + 2);
      if (end > bytes.length || end < at + 4) return;
      yield { name: marker.toString(16), start: at, end, data: bytes.subarray(at + 4, end) };
      at = end;
    }
    return;
  }
  for (let at = kind === 'png' ? 8 : 12; at + 8 <= bytes.length;) {
    const size = view.getUint32(at + (kind === 'png' ? 0 : 4), kind === 'webp'), end = kind === 'png' ? at + 12 + size : at + 8 + size + size % 2;
    if (end > bytes.length + 1) return;
    yield { name: ascii(bytes, at + (kind === 'png' ? 4 : 0), 4), start: at, end: Math.min(end, bytes.length), data: bytes.subarray(at + 8, at + 8 + size) };
    at = end;
  }
}
const isExif = (part: Part, kind: Kind) => kind === 'jpeg' ? part.name === 'e1' && ascii(part.data, 0, 4) === 'Exif' : kind === 'png' ? part.name === 'eXIf' : part.name === 'EXIF';

const names: Record<number, string> = {
  0x010e: 'ImageDescription', 0x010f: 'Make', 0x0110: 'Model', 0x0112: 'Orientation', 0x011a: 'XResolution', 0x011b: 'YResolution', 0x0131: 'Software', 0x0132: 'DateTime', 0x013b: 'Artist', 0x8298: 'Copyright',
  0x829a: 'ExposureTime', 0x829d: 'FNumber', 0x8822: 'ExposureProgram', 0x8827: 'ISO', 0x9003: 'DateTimeOriginal', 0x9004: 'DateTimeDigitized', 0x9010: 'OffsetTime', 0x9204: 'ExposureBias', 0x9207: 'MeteringMode', 0x9209: 'Flash', 0x920a: 'FocalLength', 0xa001: 'ColorSpace', 0xa002: 'PixelWidth', 0xa003: 'PixelHeight', 0xa402: 'ExposureMode', 0xa403: 'WhiteBalance', 0xa404: 'DigitalZoom', 0xa405: 'FocalLength35mm', 0xa430: 'CameraOwner', 0xa431: 'BodySerialNumber', 0xa433: 'LensMake', 0xa434: 'LensModel', 0xa435: 'LensSerialNumber',
};
const gpsNames: Record<number, string> = { 1: 'GPSLatitudeRef', 2: 'GPSLatitude', 3: 'GPSLongitudeRef', 4: 'GPSLongitude', 5: 'GPSAltitudeRef', 6: 'GPSAltitude', 7: 'GPSTimeStamp', 0x11: 'GPSImgDirection', 0x1d: 'GPSDateStamp' };
type Value = string | readonly number[];
/** Tags of a TIFF block, the form EXIF is stored in. */
export function readTiff(bytes: Uint8Array): Map<string, Value> {
  const found = new Map<string, Value>(), order = ascii(bytes, 0, 2);
  if (order !== 'II' && order !== 'MM') return found;
  const little = order === 'II', view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length), seen = new Set<number>();
  const sizes = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8];
  function directory(at: number, table: Record<number, string>) {
    if (seen.has(at) || at < 8 || at + 2 > bytes.length) return;
    seen.add(at);
    const count = view.getUint16(at, little);
    for (let index = 0; index < count; index++) {
      const entry = at + 2 + index * 12;
      if (entry + 12 > bytes.length) return;
      const tag = view.getUint16(entry, little), type = view.getUint16(entry + 2, little), length = view.getUint32(entry + 4, little), size = sizes[type] ?? 0, bytesLong = size * length;
      const start = bytesLong > 4 ? view.getUint32(entry + 8, little) : entry + 8;
      if (tag === 0x8769 || tag === 0x8825) { directory(view.getUint32(entry + 8, little), tag === 0x8825 ? gpsNames : names); continue; }
      const name = table[tag];
      if (!name || !size || start + bytesLong > bytes.length || bytesLong > 65_536) continue;
      if (type === 2) { const text = new TextDecoder().decode(bytes.subarray(start, start + length)).replace(/\0[\s\S]*$/, '').trim(); if (text) found.set(name, text); continue; }
      found.set(name, Array.from({ length }, (_, item) => {
        const spot = start + item * size;
        if (type === 3) return view.getUint16(spot, little);
        if (type === 8) return view.getInt16(spot, little);
        if (type === 4) return view.getUint32(spot, little);
        if (type === 9) return view.getInt32(spot, little);
        if (type === 5) return view.getUint32(spot, little) / view.getUint32(spot + 4, little);
        if (type === 10) return view.getInt32(spot, little) / view.getInt32(spot + 4, little);
        return type === 11 ? view.getFloat32(spot, little) : type === 12 ? view.getFloat64(spot, little) : bytes[spot];
      }));
    }
  }
  if (bytes.length >= 8) directory(view.getUint32(4, little), names);
  return found;
}
export function readMetadata(bytes: Uint8Array) {
  const kind = pictureKind(bytes), other: string[] = [];
  let tags = new Map<string, Value>();
  if (kind) for (const part of parts(bytes, kind)) {
    if (isExif(part, kind)) tags = readTiff(ascii(part.data, 0, 4) === 'Exif' ? part.data.subarray(6) : part.data);
    else if (kind === 'jpeg' && part.name === 'e1') other.push('XMP');
    else if (kind === 'jpeg' && part.name === 'ed') other.push('IPTC / Photoshop');
    else if (kind === 'jpeg' && part.name === 'fe') other.push('Comment: ' + new TextDecoder().decode(part.data).slice(0, 300));
    else if (kind === 'webp' && part.name === 'XMP ') other.push('XMP');
    else if (kind === 'png' && /^[tiz](EXt|TXt)$/.test(part.name)) { const end = part.data.indexOf(0), key = ascii(part.data, 0, end); other.push(part.name === 'tEXt' ? `${key}: ${ascii(part.data, end + 1, 300)}` : key); }
    else if ((kind === 'jpeg' && part.name === 'e2' && ascii(part.data, 0, 11) === 'ICC_PROFILE') || part.name === 'iCCP' || part.name === 'ICCP') other.push('ICC');
  }
  return { kind, tags, other: [...new Set(other)] };
}
/** The one tag kept: without it a photo taken upright would turn on its side. */
function orientationBlock(value: number) {
  return Uint8Array.of(0xff, 0xe1, 0, 34, 69, 120, 105, 102, 0, 0, 77, 77, 0, 42, 0, 0, 0, 8, 0, 1, 1, 18, 0, 3, 0, 0, 0, 1, 0, value, 0, 0, 0, 0, 0, 0);
}
export function removeMetadata(bytes: Uint8Array): Uint8Array | undefined {
  const { kind, tags } = readMetadata(bytes);
  if (!kind) return;
  const drop = (part: Part) => kind === 'jpeg' ? /^(e1|e[3-9a-df]|fe)$/.test(part.name) || (part.name === 'e2' && ascii(part.data, 0, 11) !== 'ICC_PROFILE') : kind === 'png' ? /^(eXIf|tEXt|iTXt|zTXt|tIME)$/.test(part.name) : /^(EXIF|XMP )$/.test(part.name);
  const kept: Uint8Array[] = [], turn = tags.get('Orientation')?.[0];
  let from = kind === 'jpeg' ? 2 : 0;
  if (kind === 'jpeg') { kept.push(bytes.subarray(0, 2)); if (typeof turn === 'number' && turn > 1 && turn < 9) kept.push(orientationBlock(turn)); }
  for (const part of parts(bytes, kind)) if (drop(part)) { kept.push(bytes.subarray(from, part.start)); from = part.end; }
  kept.push(bytes.subarray(from));
  const result = new Uint8Array(kept.reduce((sum, piece) => sum + piece.length, 0));
  let at = 0;
  for (const piece of kept) { result.set(piece, at); at += piece.length; }
  if (kind === 'webp') {
    new DataView(result.buffer).setUint32(4, result.length - 8, true);
    // Extended header: clear the "has EXIF" and "has XMP" flags.
    if (ascii(result, 12, 4) === 'VP8X') result[20] &= ~12;
  }
  return result;
}
export function gpsPosition(tags: ReadonlyMap<string, Value>) {
  const degrees = (key: string, negative: string) => { const value = tags.get(key); if (!Array.isArray(value) || value.length < 2) return NaN; const total = value[0] + value[1] / 60 + (value[2] || 0) / 3600; return tags.get(key + 'Ref') === negative ? -total : total; };
  const latitude = degrees('GPSLatitude', 'S'), longitude = degrees('GPSLongitude', 'W');
  return Number.isFinite(latitude) && Number.isFinite(longitude) ? { latitude, longitude } : undefined;
}

import { InputError } from '../../shared/quick-tool/types.ts';

/** Reads the facts in a font file. Tables follow the OpenType specification; WOFF and WOFF2 are unpacked first. */
type Tables = Map<string, DataView>;
export type FontFacts = {
  format: string; fonts: number; tables: string[]; names: Map<number, string>;
  glyphs?: number; unitsPerEm?: number; weight?: number; width?: number; embedding?: number; italic?: boolean;
  ascent?: number; descent?: number; axes: { tag: string; min: number; initial: number; max: number }[];
  features: string[]; characters: Set<number>;
};
const broken = () => new InputError('This file is not a font this tool can read, or it is damaged.', 'Tệp này không phải phông chữ đọc được, hoặc đã hỏng.');
const tagAt = (view: DataView, at: number) => String.fromCharCode(view.getUint8(at), view.getUint8(at + 1), view.getUint8(at + 2), view.getUint8(at + 3));
const part = (view: DataView, at: number, length: number) => new DataView(view.buffer, view.byteOffset + at, Math.min(length, view.byteLength - at));
const largest = 64 * 1024 * 1024;

const knownTags = 'cmap head hhea hmtx maxp name OS/2 post cvt  fpgm glyf loca prep CFF  VORG EBDT EBLC gasp hdmx kern LTSH PCLT VDMX vhea vmtx BASE GDEF GPOS GSUB EBSC JSTF MATH CBDT CBLC COLR CPAL SVG  sbix acnt avar bdat bloc bsln cvar fdsc feat fmtx fvar gvar hsty just lcar mort morx opbd prop trak Zapf Silf Glat Gloc Feat Sill'.match(/.{4}(?: |$)/g)!.map((tag) => tag.slice(0, 4));

function plainTables(file: DataView, at: number): Tables {
  const tables: Tables = new Map();
  for (let index = 0, count = file.getUint16(at + 4); index < count; index++) { const entry = at + 12 + index * 16; tables.set(tagAt(file, entry), part(file, file.getUint32(entry + 8), file.getUint32(entry + 12))); }
  return tables;
}

async function inflate(bytes: Uint8Array<ArrayBuffer>) {
  return new DataView(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
}
async function woffTables(file: DataView): Promise<Tables> {
  const tables: Tables = new Map();
  for (let index = 0, count = file.getUint16(12); index < count; index++) {
    const entry = 44 + index * 20, tag = tagAt(file, entry), packed = part(file, file.getUint32(entry + 4), file.getUint32(entry + 8)), size = file.getUint32(entry + 12);
    if (size > largest) throw broken();
    // Outlines are big and not needed.
    tables.set(tag, tag === 'glyf' || tag === 'CFF ' || packed.byteLength >= size ? packed : await inflate(new Uint8Array(packed.buffer as ArrayBuffer, packed.byteOffset, packed.byteLength)));
  }
  return tables;
}

async function woff2Tables(file: DataView): Promise<Tables> {
  let at = 48;
  const base128 = () => { let value = 0; for (let index = 0; index < 5; index++) { const byte = file.getUint8(at++); value = value * 128 + (byte & 127); if (!(byte & 128)) return value; } throw broken(); };
  const list: [tag: string, length: number][] = [];
  let total = 0;
  for (let index = 0, count = file.getUint16(12); index < count; index++) {
    const flags = file.getUint8(at++);
    let tag = knownTags[flags & 63];
    if ((flags & 63) === 63) { tag = tagAt(file, at); at += 4; }
    let length = base128();
    const version = flags >> 6;
    if (tag === 'glyf' || tag === 'loca' ? version !== 3 : version !== 0) length = base128();
    list.push([tag, length]);
    total += length;
  }
  if (total > largest) throw broken();
  const { default: decompress } = await import('brotli/decompress.js');
  const bytes = decompress(new Uint8Array(file.buffer as ArrayBuffer, file.byteOffset + at, file.getUint32(20)), total), all = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), tables: Tables = new Map();
  let start = 0;
  for (const [tag, length] of list) { tables.set(tag, part(all, start, length)); start += length; }
  return tables;
}

function readNames(view: DataView | undefined) {
  const names = new Map<number, string>(), ranks = new Map<number, number>();
  if (!view) return names;
  for (let index = 0, count = view.getUint16(2), texts = view.getUint16(4); index < count; index++) {
    const at = 6 + index * 12, platform = view.getUint16(at), language = view.getUint16(at + 4), id = view.getUint16(at + 6);
    const rank = platform === 3 ? language === 0x409 ? 4 : 2 : platform === 0 ? 3 : 1;
    if (rank <= (ranks.get(id) ?? 0)) continue;
    const bytes = part(view, texts + view.getUint16(at + 10), view.getUint16(at + 8)), text = new TextDecoder(platform === 1 ? 'macintosh' : 'utf-16be').decode(bytes as DataView<ArrayBuffer>).replace(/\0/g, '').trim();
    if (text) { names.set(id, text); ranks.set(id, rank); }
  }
  return names;
}

function readCharacters(view: DataView | undefined) {
  const characters = new Set<number>();
  if (!view) return characters;
  const tables = Array.from({ length: view.getUint16(2) }, (_, index) => ({ platform: view.getUint16(4 + index * 8), encoding: view.getUint16(6 + index * 8), at: view.getUint32(8 + index * 8) }));
  const add = (from: number, to: number) => { for (let code = from; code <= Math.min(to, 0x10ffff); code++) characters.add(code); };
  for (const { at } of tables.filter(({ platform, encoding }) => platform === 0 && encoding !== 5 || platform === 3 && (encoding === 1 || encoding === 10 || encoding === 0))) {
    const format = view.getUint16(at);
    if (format === 12) for (let index = 0, count = view.getUint32(at + 12); index < count; index++) add(view.getUint32(at + 16 + index * 12), view.getUint32(at + 20 + index * 12));
    else if (format === 6) add(view.getUint16(at + 6), view.getUint16(at + 6) + view.getUint16(at + 8) - 1);
    else if (format === 4) {
      const size = view.getUint16(at + 6);
      for (let index = 0; index < size; index += 2) {
        const end = view.getUint16(at + 14 + index), start = view.getUint16(at + 16 + size + index), delta = view.getUint16(at + 16 + size * 2 + index), offsetAt = at + 16 + size * 3 + index, offset = view.getUint16(offsetAt);
        for (let code = start; code <= end && code !== 0xffff; code++) {
          const glyphAt = offsetAt + offset + (code - start) * 2, glyph = offset ? glyphAt + 1 < view.byteLength ? view.getUint16(glyphAt) : 0 : (code + delta) & 0xffff;
          if (glyph) characters.add(code);
        }
      }
    }
  }
  return characters;
}

function readFeatures(view: DataView | undefined) {
  if (!view || view.byteLength < 10) return [];
  const at = view.getUint16(6);
  return Array.from({ length: view.getUint16(at) }, (_, index) => tagAt(view, at + 2 + index * 6));
}

export async function readFont(buffer: ArrayBuffer): Promise<FontFacts> {
  try {
    const file = new DataView(buffer), kind = tagAt(file, 0), collection = kind === 'ttcf';
    const format = kind === 'wOFF' ? 'WOFF' : kind === 'wOF2' ? 'WOFF2' : kind === 'OTTO' ? 'OpenType (CFF)' : collection ? 'TrueType Collection' : kind === '\0\x01\0\0' || kind === 'true' ? 'TrueType' : '';
    if (!format || kind === 'wOF2' && tagAt(file, 4) === 'ttcf') throw broken();
    const tables = kind === 'wOFF' ? await woffTables(file) : kind === 'wOF2' ? await woff2Tables(file) : plainTables(file, collection ? file.getUint32(12) : 0);
    const head = tables.get('head'), os2 = tables.get('OS/2'), hhea = tables.get('hhea'), fvar = tables.get('fvar');
    const axes = fvar ? Array.from({ length: fvar.getUint16(8) }, (_, index) => { const at = fvar.getUint16(4) + index * fvar.getUint16(10), value = (from: number) => fvar.getInt32(at + from) / 65536; return { tag: tagAt(fvar, at), min: value(4), initial: value(8), max: value(12) }; }) : [];
    return {
      format, fonts: collection ? file.getUint32(8) : 1, tables: [...tables.keys()].map((tag) => tag.trim()), names: readNames(tables.get('name')),
      glyphs: tables.get('maxp')?.getUint16(4), unitsPerEm: head?.getUint16(18), weight: os2?.getUint16(4), width: os2?.getUint16(6), embedding: os2?.getUint16(8),
      italic: head && (head.getUint16(44) & 2) !== 0, ascent: hhea?.getInt16(4), descent: hhea?.getInt16(6), axes,
      features: [...new Set([...readFeatures(tables.get('GSUB')), ...readFeatures(tables.get('GPOS'))])].sort(), characters: readCharacters(tables.get('cmap')),
    };
  } catch (error) { throw error instanceof InputError ? error : broken(); }
}

/** Letters and signs each script needs, enough to say whether a text in it will show. */
export const scripts: readonly (readonly [name: readonly [string, string], sample: string])[] = [
  [['English', 'Tiếng Anh'], 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'],
  [['Vietnamese', 'Tiếng Việt'], 'ĂÂĐÊÔƠƯăâđêôơưẠẢẤẦẨẪẬẮẰẲẴẶẸẺẼẾỀỂỄỆỈỊỌỎỐỒỔỖỘỚỜỞỠỢỤỦỨỪỬỮỰỲỴỶỸạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹÁÀÃÉÈÍÌĨÓÒÕÚÙŨÝáàãéèíìĩóòõúùũý'],
  [['Western European', 'Tây Âu'], 'ÄÅÆÇÈÉÊËÎÏÑÖØÜßàâäåæçèéêëîïñôöøùûüÿŒœ€'],
  [['Central European', 'Trung Âu'], 'ĄĆČĎĘĚŁŃŇŐŘŚŠŤŮŰŹŻŽąćčďęěłńňőřśšťůűźżž'],
  [['Greek', 'Hy Lạp'], 'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩαβγδεζηθικλμνξοπρσςτυφχψω'],
  [['Cyrillic', 'Kirin'], 'АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдежзийклмнопрстуфхцчшщъыьэюяЁё'],
  [['Hebrew', 'Do Thái'], 'אבגדהוזחטיכלמנסעפצקרשת'], [['Arabic', 'Ả Rập'], 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي'], [['Thai', 'Thái'], 'กขคงจฉชซญดตถทธนบปผฝพฟภมยรลวศษสหอฮ'],
  [['Hindi', 'Hindi'], 'अआइईउऊएऐओऔकखगघचछजझटठडढणतथदधनपफबभमयरलवशषसह'], [['Japanese kana', 'Kana Nhật'], 'あいうえおかきくけこさしすせそアイウエオカキクケコサシスセソ'], [['Korean', 'Hàn'], '가나다라마바사아자차카타파하'], [['Chinese', 'Trung'], '的一是不了人我在有他这中大来上国'],
];

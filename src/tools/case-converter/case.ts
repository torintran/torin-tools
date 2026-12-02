/**
 * Splits identifiers and phrases into words and joins them in common naming styles.
 * Word boundaries: any character that is not a letter or digit, a lowercase→uppercase change (fooBar),
 * the last capital of an acronym before a lowercase letter (XMLHttp → XML Http) and a digit before a
 * capital (v2Api → v2 Api). Digits stay with the letters before them.
 */
export const cases = [
  'camel', 'pascal', 'snake', 'constant', 'kebab', 'train', 'dot', 'path', 'title', 'sentence', 'lower', 'upper',
] as const;
export type CaseName = typeof cases[number];
export const maxInputLength = 200_000;

export function splitWords(text: string): string[] {
  return text
    .replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, '$1 $2')
    .replace(/(\p{N})(\p{Lu})/gu, '$1 $2')
    .split(/[^\p{L}\p{N}\p{M}]+/u)
    .filter(Boolean);
}

// Without a Turkish locale, İ lowercases to i + U+0307 (combining dot above); identifiers want a plain i.
const lower = (word: string) => word.toLowerCase().replace(/i\u0307/g, 'i');
const upper = (word: string) => word.toUpperCase();
const capital = (word: string) => {
  const [first = '', ...rest] = Array.from(word);
  return first.toUpperCase() + lower(rest.join(''));
};

function convertLine(line: string, name: CaseName) {
  const words = splitWords(line);
  switch (name) {
    case 'camel': return words.map((word, index) => index ? capital(word) : lower(word)).join('');
    case 'pascal': return words.map(capital).join('');
    case 'snake': return words.map(lower).join('_');
    case 'constant': return words.map(upper).join('_');
    case 'kebab': return words.map(lower).join('-');
    case 'train': return words.map(capital).join('-');
    case 'dot': return words.map(lower).join('.');
    case 'path': return words.map(lower).join('/');
    case 'title': return words.map(capital).join(' ');
    case 'sentence': return words.map((word, index) => index ? lower(word) : capital(word)).join(' ');
    case 'lower': return line.toLowerCase();
    case 'upper': return line.toUpperCase();
  }
}

/** Each line is converted on its own, so a list of names stays a list. */
export function convertCase(text: string, name: CaseName) {
  return text.split(/\r?\n/).map((line) => convertLine(line, name)).join('\n');
}

export type SlugOptions = { separator: '-' | '_'; maxLength: number; lowercase: boolean };

/** Removes accents (including Vietnamese đ/Đ), drops emoji and symbols, and joins the words with the separator. */
export function slugLine(line: string, { separator, maxLength, lowercase }: SlugOptions) {
  const plain = line.normalize('NFD').replace(/\p{M}+/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/Æ/g, 'AE').replace(/ø/g, 'o').replace(/Ø/g, 'O').replace(/ł/g, 'l').replace(/Ł/g, 'L');
  const words = plain.replace(/['’]/g, '').split(/[^A-Za-z0-9]+/).filter(Boolean);
  let slug = words.join(separator);
  if (lowercase) slug = slug.toLowerCase();
  if (maxLength > 0 && slug.length > maxLength) {
    const cut = slug.slice(0, maxLength + 1);
    const boundary = cut.lastIndexOf(separator);
    slug = (boundary > 0 ? cut.slice(0, boundary) : slug.slice(0, maxLength)).replace(new RegExp('\\' + separator + '+$'), '');
  }
  return slug;
}

export function slugify(text: string, options: SlugOptions) {
  return text.split(/\r?\n/).map((line) => slugLine(line, options)).join('\n');
}

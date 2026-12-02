import { decodeHTML, encodeNonAsciiHTML, escapeUTF8 } from 'entities';

/**
 * HTML character references (WHATWG HTML §13.5). Decoding follows the browser's rules for text,
 * including legacy references without `;` (`&amp`, `&copy`), the Windows-1252 remap for &#128;–&#159;
 * and U+FFFD for &#0;, surrogates and code points above U+10FFFF.
 */
export type EntityScope = 'minimal' | 'nonAscii';
export type EntityForm = 'named' | 'decimal' | 'hex';
export const maxInputLength = 2_000_000;

const minimal = /["&'<>]/g;
const minimalAndNonAscii = /["&'<>]|[^\x00-\x7E]/gu;
const reference = /&(?:[a-z][a-z0-9]*|#\d+|#x[0-9a-f]+);/i;

export function encodeEntities(text: string, scope: EntityScope, form: EntityForm) {
  if (form === 'named') return scope === 'minimal' ? escapeUTF8(text) : encodeNonAsciiHTML(text);
  const pattern = scope === 'minimal' ? minimal : minimalAndNonAscii;
  return text.replace(pattern, (char) => {
    const code = char.codePointAt(0)!;
    return form === 'hex' ? '&#x' + code.toString(16).toUpperCase() + ';' : '&#' + code + ';';
  });
}

export function decodeEntities(text: string) {
  return decodeHTML(text);
}

/** True when the text already holds character references, so encoding it again would give `&amp;amp;`. */
export function hasReferences(text: string) {
  return reference.test(text);
}

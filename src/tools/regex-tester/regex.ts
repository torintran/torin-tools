/**
 * JavaScript regular expressions (the browser's own engine). Matching runs in a Worker
 * through `runRegex` so a catastrophic pattern can be stopped; this module itself is pure.
 */
export const allFlags = ['g', 'i', 'm', 's', 'u', 'v', 'y', 'd'] as const;
export type Flag = typeof allFlags[number];
export const maxMatches = 1000;
export const maxTextLength = 500_000;
export const maxPatternLength = 5000;

export function supportedFlags(): Flag[] {
  return allFlags.filter((flag) => {
    try { new RegExp('', flag); return true; } catch { return false; }
  });
}

export type RegexJob = { pattern: string; flags: string; text: string; replacement?: string };

export type MatchGroup = { name?: string; value?: string; start?: number; end?: number };
export type RegexMatch = { index: number; end: number; value: string; groups: MatchGroup[] };
export type RegexResult = {
  matches: RegexMatch[];
  /** True when more than `maxMatches` matches exist; only the first ones are listed. */
  truncated: boolean;
  /** Without g or y, JavaScript stops at the first match. */
  firstOnly: boolean;
  groupCount: number;
  replaced?: string;
};

export class RegexSyntaxError extends Error {
  constructor(readonly detail: string) { super(detail); this.name = 'RegexSyntaxError'; }
}

export function compile(pattern: string, flags: string) {
  try {
    return new RegExp(pattern, flags);
  } catch (error) {
    // Engine messages look like "Invalid regular expression: /(/: Unterminated group"; keep the reason.
    const message = error instanceof Error ? error.message : String(error);
    throw new RegexSyntaxError(message.replace(/^Invalid regular expression: \/[\s\S]*\/[a-z]*: /, '').replace(/^Invalid flags supplied to RegExp constructor '[a-z]*'$/, 'Invalid flags'));
  }
}

/**
 * Names of the capture groups in source order (undefined for unnamed groups), found by scanning
 * the pattern: escapes and character classes are skipped, and only `(` and `(?<name>` capture.
 */
export function groupNames(pattern: string): (string | undefined)[] {
  const names: (string | undefined)[] = [];
  let inClass = 0;
  for (let at = 0; at < pattern.length; at++) {
    const char = pattern[at];
    if (char === '\\') { at++; continue; }
    if (inClass) {
      if (char === '[') inClass++; // nested classes only exist with the v flag; harmless otherwise
      else if (char === ']') inClass--;
      continue;
    }
    if (char === '[') { inClass = 1; continue; }
    if (char !== '(') continue;
    if (pattern[at + 1] !== '?') { names.push(undefined); continue; }
    const named = /^\(\?<([^=!>][^>]*)>/.exec(pattern.slice(at));
    if (named) names.push(named[1]);
  }
  return names;
}

export function runRegex({ pattern, flags, text, replacement }: RegexJob): RegexResult {
  const regex = compile(pattern, flags);
  // Always ask for indices so groups can be located; `d` does not change what matches.
  const searchFlags = (flags.includes('d') ? flags : flags + 'd');
  const global = flags.includes('g');
  const names = groupNames(pattern);
  const matches: RegexMatch[] = [];
  let truncated = false;

  const iterator = global
    ? text.matchAll(compile(pattern, searchFlags))
    : [compile(pattern, searchFlags).exec(text)].filter((match) => match !== null);
  let groupCount = 0;
  for (const match of iterator) {
    if (matches.length === maxMatches) { truncated = true; break; }
    groupCount = match.length - 1;
    const groups: MatchGroup[] = [];
    for (let index = 1; index < match.length; index++) {
      const range = match.indices?.[index];
      groups.push({ name: names[index - 1], value: match[index], start: range?.[0], end: range?.[1] });
    }
    matches.push({ index: match.index!, end: match.index! + match[0].length, value: match[0], groups });
  }
  return {
    matches,
    truncated,
    firstOnly: !global,
    groupCount: matches.length ? groupCount : names.length,
    replaced: replacement === undefined ? undefined : text.replace(regex, replacement),
  };
}

/** Splits the text into plain and matched parts for highlighting. Zero-length matches are skipped. */
export function segments(text: string, matches: readonly RegexMatch[]) {
  const parts: { text: string; match?: number }[] = [];
  let at = 0;
  matches.forEach((match, index) => {
    if (match.end === match.index || match.index < at) return;
    if (match.index > at) parts.push({ text: text.slice(at, match.index) });
    parts.push({ text: text.slice(match.index, match.end), match: index });
    at = match.end;
  });
  if (at < text.length) parts.push({ text: text.slice(at) });
  return parts;
}

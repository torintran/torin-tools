/**
 * Tool search shared by the catalog filter and quick search.
 * Matching ignores case, Vietnamese diacritics (including đ), punctuation and spacing,
 * so "giai ma", "base 64", "uuid-v4" and "B64" all find what users expect.
 */
export function normalizeSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** Common abbreviations and alternative names → words that appear in tool names or keywords. */
const synonyms: Record<string, string[]> = {
  b64: ['base64'],
  guid: ['uuid'],
  epoch: ['unix', 'timestamp'],
  datetime: ['date'],
  prettify: ['format'],
  beautify: ['format'],
  pretty: ['format'],
  bearer: ['jwt'],
  cert: ['certificate'],
  pfx: ['p12'],
  percent: ['url'],
  urlencode: ['url'],
  urldecode: ['url'],
  compare: ['diff'],
  difference: ['diff'],
  celsius: ['temperature'],
  fahrenheit: ['temperature'],
  vendor: ['mac'],
};

export type SearchFields = { name: string; keywords: readonly string[]; other: readonly string[] };

type Prepared = { name: string; nameCompact: string; keywords: string; all: string; allCompact: string };

function prepare(fields: SearchFields): Prepared {
  const name = normalizeSearch(fields.name);
  const keywords = normalizeSearch(fields.keywords.join(' '));
  const all = [name, keywords, normalizeSearch(fields.other.join(' '))].join(' ');
  return { name, nameCompact: name.replace(/ /g, ''), keywords, all, allCompact: all.replace(/ /g, '') };
}

function tokenScore(token: string, entry: Prepared): number {
  const candidates = [token, ...(synonyms[token] ?? [])];
  let best = 0;
  for (const word of candidates) {
    if (entry.name.split(' ').some((part) => part.startsWith(word))) best = Math.max(best, 4);
    else if (entry.nameCompact.includes(word)) best = Math.max(best, 3);
    else if (entry.keywords.includes(word)) best = Math.max(best, 2);
    else if (entry.all.includes(word) || entry.allCompact.includes(word)) best = Math.max(best, 1);
  }
  return best;
}

/** Score an entry for a query; 0 means no match. Every query word must match somewhere. */
export function scoreMatch(query: string, fields: SearchFields): number {
  const normalized = normalizeSearch(query);
  if (!normalized) return 1;
  const entry = prepare(fields);
  const compactQuery = normalized.replace(/ /g, '');
  // "base 64" and "uuidv4" style queries: the query without spaces appears as one word.
  const compactBonus = compactQuery.length > 2 && entry.allCompact.includes(compactQuery) ? 1 : 0;
  let total = 0;
  for (const token of normalized.split(' ')) {
    const score = tokenScore(token, entry);
    if (!score) return compactBonus ? compactBonus + (entry.nameCompact.includes(compactQuery) ? 4 : 0) : 0;
    total += score;
  }
  return total + compactBonus;
}

/** Filter and rank by score, keeping the original order for ties. */
export function rankMatches<T>(query: string, items: readonly T[], fields: (item: T) => SearchFields): T[] {
  if (!normalizeSearch(query)) return [...items];
  return items
    .map((item, index) => ({ item, index, score: scoreMatch(query, fields(item)) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ item }) => item);
}

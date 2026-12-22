import { InputError, type Field, type Mode, type Row } from '../../shared/quick-tool/types.ts';

export function parseUrl(value: string): URL {
  const text = value.trim();
  for (const candidate of [text, 'https://' + text]) {
    if (candidate === text && !/^[a-z][a-z0-9+.-]*:/i.test(text)) continue;
    if (candidate === text && /^[\w.-]+:\d+(?:[/?#]|$)/.test(text)) continue; // host:port without a scheme
    try { return new URL(candidate); } catch { /* Try the next reading. */ }
  }
  throw new InputError('This is not a valid URL.', 'URL không hợp lệ.');
}

/** Parameters in order, repeats kept. Accepts a full URL, `?a=1` or `a=1&b=2`. */
export function parseQuery(value: string): [string, string][] {
  const text = value.trim().replace(/#.*$/s, '');
  const query = text.includes('?') ? text.slice(text.indexOf('?') + 1) : /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? '' : text;
  return [...new URLSearchParams(query)];
}

const trackingPrefixes = ['utm_', 'mtm_', 'pk_', 'hsa_', 'oly_', 'vero_', '_hs'];
const trackingNames = new Set(['fbclid', 'gclid', 'gclsrc', 'dclid', 'gbraid', 'wbraid', 'msclkid', 'yclid', 'ttclid', 'twclid', 'li_fat_id', 'igshid', 'igsh', 'mc_cid', 'mc_eid', 'mkt_tok', 's_cid', 'wickedid', 'epik', 'srsltid', 'zanpid', 'rb_clickid']);
export const isTracking = (name: string) => trackingNames.has(name.toLowerCase()) || trackingPrefixes.some((prefix) => name.toLowerCase().startsWith(prefix));

/** Drops only the tracking parameters; everything else stays byte for byte as it was. */
export function cleanUrl(value: string, onlyUtm = false) {
  const url = value.trim();
  parseUrl(url);
  const hashAt = url.indexOf('#');
  const hash = hashAt < 0 ? '' : url.slice(hashAt);
  const base = hashAt < 0 ? url : url.slice(0, hashAt);
  const queryAt = base.indexOf('?');
  if (queryAt < 0) return { url, removed: [] as string[] };
  const removed: string[] = [];
  const kept = base.slice(queryAt + 1).split('&').filter((part) => {
    let name = part.split('=')[0];
    try { name = decodeURIComponent(name); } catch { /* Keep the raw name. */ }
    if (onlyUtm ? !name.toLowerCase().startsWith('utm_') : !isTracking(name)) return true;
    removed.push(name);
    return false;
  });
  return { url: base.slice(0, queryAt) + (kept.length ? '?' + kept.join('&') : '') + hash, removed };
}

export function buildUrl(base: string, pairs: readonly (readonly [string, string])[]) {
  const query = pairs.filter(([name]) => name).map(([name, value]) => encodeURIComponent(name) + '=' + encodeURIComponent(value)).join('&');
  if (!base.trim()) return query && '?' + query;
  const url = parseUrl(base);
  const existing = url.search.replace(/^\?/, '');
  url.search = [existing, query].filter(Boolean).join('&');
  return url.href;
}

const url = (example: string): Field => ({ id: 'url', kind: 'text', label: 'URL', example });
const head = [['Parameter', 'Tham số'], ['Value', 'Giá trị']] as const;
const utm = (id: string, label: string, example: string, optional = true): Field => ({ id, kind: 'text', label, example, optional });

export const modes: readonly Mode[] = [
  { id: 'url-parser', wide: true, fields: [url('https://user@shop.example.com:8443/products/42?color=blue&size=M#reviews')], run: (values) => {
    const parsed = parseUrl(values.url);
    const rows: Row[] = ([['Protocol', 'Giao thức', parsed.protocol], ['Username', 'Tên đăng nhập', parsed.username], ['Password', 'Mật khẩu', parsed.password], ['Host', 'Máy chủ', parsed.hostname],
      ['Port', 'Cổng', parsed.port], ['Origin', 'Origin', parsed.origin === 'null' ? '' : parsed.origin], ['Path', 'Đường dẫn', parsed.pathname], ['Query', 'Query', parsed.search], ['Fragment', 'Fragment', parsed.hash]] as const)
      .filter(([, , value]) => value).map(([en, vi, value]) => [[en, vi], value]);
    const params = [...parsed.searchParams];
    return { rows, table: params.length ? { head, rows: params } : undefined };
  } },
  { id: 'query-string-parser', wide: true, fields: [{ ...url('https://example.com/search?q=red+shoes&page=2&tag=a&tag=b'), label: ['URL or query string', 'URL hoặc query string'] }],
    run: (values) => ({ table: { head, rows: parseQuery(values.url) } }) },
  { id: 'query-string-builder', fields: [{ ...url('https://example.com/search'), id: 'base', label: ['Base URL (optional)', 'URL gốc (không bắt buộc)'], optional: true },
    { id: 'pairs', kind: 'area', label: ['Parameters, one per line', 'Tham số, mỗi dòng một cặp'], placeholder: 'name=value', example: 'q=red shoes\npage=2\nlang=vi' }],
  run: (values) => ({ text: buildUrl(values.base ?? '', values.pairs.split(/\r?\n/).filter((line) => line.trim()).map((line) => { const at = line.indexOf('='); return at < 0 ? [line.trim(), ''] as const : [line.slice(0, at).trim(), line.slice(at + 1).trim()] as const; })) }) },
  { id: 'url-cleaner', fields: [{ id: 'urls', kind: 'area', label: ['Links, one per line', 'Liên kết, mỗi dòng một link'], placeholder: 'https://…', example: 'https://example.com/post?id=7&utm_source=news&fbclid=abc123' }, { id: 'onlyUtm', kind: 'check', label: ['Only remove utm_ parameters', 'Chỉ xóa tham số utm_'] }],
    run: (values) => {
      const results = values.urls.split(/\r?\n/).filter((line) => line.trim()).map((line) => cleanUrl(line, values.onlyUtm === '1'));
      const removed = results.flatMap((result) => result.removed);
      return { text: results.map((result) => result.url).join('\n'), note: removed.length ? [`Removed: ${removed.join(', ')}`, `Đã xóa: ${removed.join(', ')}`] : ['No tracking parameters found.', 'Không có tham số theo dõi.'] };
    } },
  { id: 'utm-builder', wide: true, fields: [{ ...url('https://example.com/sale'), label: ['Website URL', 'URL trang web'] }, utm('source', 'utm_source', 'newsletter', false), utm('medium', 'utm_medium', 'email', false), utm('campaign', 'utm_campaign', 'spring_sale', false), utm('term', 'utm_term', 'running shoes'), utm('content', 'utm_content', 'header_link')],
    run: (values) => ({ rows: [[['Campaign URL', 'URL chiến dịch'], buildUrl(values.url, (['source', 'medium', 'campaign', 'term', 'content'] as const).filter((key) => values[key]?.trim()).map((key) => ['utm_' + key, values[key].trim()] as const))]] }) },
];

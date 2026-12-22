import { InputError } from '../../shared/quick-tool/types.ts';

export type HttpRequest = { url: string; method: string; headers: [string, string][]; body?: string; form?: [string, string][]; user?: string; ignored: string[] };

/** Splits a command the way a POSIX shell does: quotes, backslashes, line continuations and $'…'. */
export function splitShell(command: string): string[] {
  const text = command.replace(/\\\r?\n/g, ' ').replace(/ \^\r?\n/g, ' ');
  const words: string[] = [];
  let word = '', started = false;
  for (let at = 0; at < text.length; at++) {
    const char = text[at];
    if (/\s/.test(char)) { if (started) words.push(word); word = ''; started = false; continue; }
    started = true;
    if (char === "'" || (char === '$' && text[at + 1] === "'")) {
      const ansi = char === '$';
      if (ansi) at++;
      let end = at + 1;
      while (end < text.length && text[end] !== "'") end += ansi && text[end] === '\\' ? 2 : 1;
      if (end >= text.length) throw new InputError('A quote is not closed.', 'Có dấu nháy chưa đóng.');
      const inner = text.slice(at + 1, end);
      word += ansi ? inner.replace(/\\(?:u([\da-f]{1,4})|x([\da-f]{1,2})|([\s\S]))/gi, (_, u?: string, x?: string, c?: string) => u || x ? String.fromCharCode(parseInt((u ?? x)!, 16)) : { n: '\n', r: '\r', t: '\t' }[c!] ?? c!) : inner;
      at = end;
    } else if (char === '"') {
      for (at++; ; at++) {
        if (at >= text.length) throw new InputError('A quote is not closed.', 'Có dấu nháy chưa đóng.');
        if (text[at] === '"') break;
        if (text[at] === '\\' && /["\\$`]/.test(text[at + 1] ?? '')) at++;
        word += text[at];
      }
    } else if (char === '\\' && at + 1 < text.length) word += text[++at];
    else word += char;
  }
  if (started) words.push(word);
  return words;
}

const long: Record<string, string> = { '--request': '-X', '--header': '-H', '--data': '-d', '--data-raw': '-d', '--data-ascii': '-d', '--data-binary': '-d', '--data-urlencode': 'encode', '--json': 'json', '--form': '-F', '--user': '-u', '--user-agent': '-A', '--referer': '-e', '--cookie': '-b', '--get': '-G', '--head': '-I', '--url': 'url' };
const flagsWithValue = new Set(['-o', '--output', '-m', '--max-time', '--connect-timeout', '-x', '--proxy', '--cacert', '--cert', '-E', '--key', '-w', '--write-out', '--retry', '-c', '--cookie-jar', '-T', '--upload-file', '--resolve']);
const harmless = new Set(['-s', '-S', '-L', '-k', '-i', '-v', '-f', '--silent', '--show-error', '--location', '--insecure', '--include', '--verbose', '--compressed', '--fail', '--http2', '--http1.1', '-#']);

export function parseCurl(command: string): HttpRequest {
  const words = splitShell(command.trim());
  if (!/^(.*[/\\])?curl(\.exe)?$/i.test(words[0] ?? '')) throw new InputError('The command must start with curl.', 'Lệnh phải bắt đầu bằng curl.');
  const request: HttpRequest = { url: '', method: '', headers: [], ignored: [] }, data: string[] = [];
  let get = false;
  for (let at = 1; at < words.length; at++) {
    let word = words[at], value: string | undefined;
    if (word.startsWith('--') && word.includes('=')) [word, value] = [word.slice(0, word.indexOf('=')), word.slice(word.indexOf('=') + 1)];
    let flag = long[word] ?? word;
    // -XPOST and -sSL: a value glued to its flag, or several flags in one.
    if (/^-[XHdFuAeb]./.test(flag)) [flag, value] = [flag.slice(0, 2), flag.slice(2)];
    else if (/^-[sSLkivfGI]{2,}/.test(flag)) { if (flag.includes('G')) get = true; if (flag.includes('I')) request.method = 'HEAD'; if (/[XHdFuAeb]$/.test(flag)) flag = '-' + flag.at(-1); else continue; }
    const take = () => { const next = value ?? words[++at]; if (next === undefined) throw new InputError(`${word} needs a value.`, `${word} cần một giá trị.`); return next; };
    const header = (name: string, content: string) => { if (!request.headers.some(([known]) => known.toLowerCase() === name.toLowerCase())) request.headers.push([name, content]); };
    switch (flag) {
      case '-X': request.method = take().toUpperCase(); break;
      case '-H': { const line = take(), colon = line.indexOf(':'); if (colon > 0) request.headers.push([line.slice(0, colon).trim(), line.slice(colon + 1).trim()]); break; }
      case '-d': data.push(take()); break;
      case 'encode': { const item = take(), equals = item.indexOf('='); data.push(equals < 0 ? encodeURIComponent(item) : (equals ? item.slice(0, equals + 1) : '') + encodeURIComponent(item.slice(equals + 1))); break; }
      case 'json': data.push(take()); header('Content-Type', 'application/json'); header('Accept', 'application/json'); break;
      case '-F': { const item = take(), equals = item.indexOf('='); (request.form ??= []).push([item.slice(0, equals), item.slice(equals + 1)]); break; }
      case '-u': request.user = take(); break;
      case '-A': header('User-Agent', take()); break;
      case '-e': header('Referer', take()); break;
      case '-b': header('Cookie', take()); break;
      case '-G': get = true; break;
      case '-I': request.method = 'HEAD'; break;
      case 'url': request.url = take(); break;
      default:
        if (flagsWithValue.has(flag)) { request.ignored.push(flag); take(); }
        else if (flag.startsWith('-')) { if (!harmless.has(flag)) request.ignored.push(flag); }
        else if (!request.url) request.url = word;
    }
  }
  if (!request.url) throw new InputError('There is no URL in this command.', 'Lệnh này không có URL.');
  if (!/^[a-z][a-z\d+.-]*:\/\//i.test(request.url)) request.url = 'http://' + request.url;
  if (data.length && get) request.url += (request.url.includes('?') ? '&' : '?') + data.join('&');
  else if (data.length) { request.body = data.join('&'); if (!request.headers.some(([name]) => /^content-type$/i.test(name))) request.headers.push(['Content-Type', 'application/x-www-form-urlencoded']); }
  request.method ||= request.body !== undefined || request.form ? 'POST' : 'GET';
  return request;
}

const js = (value: string) => "'" + value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r/g, '\\r').replace(/\n/g, '\\n').replace(/[\u2028\u2029]/g, (char) => '\\u' + char.charCodeAt(0).toString(16)) + "'";
const shell = (value: string) => /^[\w@%+=:,./-]+$/.test(value) ? value : "'" + value.replace(/'/g, "'\\''") + "'";
const python = (value: string) => JSON.stringify(value).replace(/[\u007f-\uffff]/g, (char) => char);
const jsonBody = ({ body, headers }: HttpRequest) => {
  if (body === undefined || !headers.some(([name, value]) => /^content-type$/i.test(name) && /json/i.test(value))) return undefined;
  try { return JSON.parse(body) as unknown; } catch { return undefined; }
};
const block = (text: string, pad: string) => text.replace(/\n/g, '\n' + pad);
/** `new URL` keeps odd input out of the generated code. */
const basic = (user: string) => user.includes(':') ? user : user + ':';

export const writers: Record<string, (request: HttpRequest) => string> = {
  fetch(request) {
    const headers = [...request.headers, ...(request.user ? [['Authorization', '\u0000']] as [string, string][] : [])], data = jsonBody(request), lines: string[] = [];
    if (request.method !== 'GET') lines.push(`  method: ${js(request.method)},`);
    if (headers.length) lines.push('  headers: {', ...headers.map(([name, value]) => `    ${js(name)}: ${value === '\u0000' ? `'Basic ' + btoa(${js(basic(request.user!))})` : js(value)},`), '  },');
    if (request.form) lines.push('  body: form,');
    else if (data !== undefined) lines.push(`  body: JSON.stringify(${block(JSON.stringify(data, null, 2), '  ')}),`);
    else if (request.body !== undefined) lines.push(`  body: ${js(request.body)},`);
    const form = request.form ? 'const form = new FormData();\n' + request.form.map(([name, value]) => `form.append(${js(name)}, ${value.startsWith('@') ? `fileInput.files[0]` : js(value)});`).join('\n') + '\n\n' : '';
    return `${form}const response = await fetch(${js(request.url)}${lines.length ? `, {\n${lines.join('\n')}\n}` : ''});\nif (!response.ok) throw new Error('HTTP ' + response.status);\nconst data = await response.json();`;
  },
  axios(request) {
    const data = jsonBody(request), lines = [`  method: ${js(request.method.toLowerCase())},`, `  url: ${js(request.url)},`];
    if (request.headers.length) lines.push('  headers: {', ...request.headers.map(([name, value]) => `    ${js(name)}: ${js(value)},`), '  },');
    if (request.user) { const [name, ...rest] = request.user.split(':'); lines.push(`  auth: { username: ${js(name)}, password: ${js(rest.join(':'))} },`); }
    if (request.form) lines.push('  data: form,'); else if (data !== undefined) lines.push(`  data: ${block(JSON.stringify(data, null, 2), '  ')},`); else if (request.body !== undefined) lines.push(`  data: ${js(request.body)},`);
    const form = request.form ? 'const form = new FormData();\n' + request.form.map(([name, value]) => `form.append(${js(name)}, ${value.startsWith('@') ? 'fileInput.files[0]' : js(value)});`).join('\n') + '\n\n' : '';
    return `import axios from 'axios';\n\n${form}const { data } = await axios({\n${lines.join('\n')}\n});`;
  },
  python(request) {
    const data = jsonBody(request), args = [python(request.url)];
    const pairs = (list: [string, string][]) => '{\n' + list.map(([name, value]) => `        ${python(name)}: ${python(value)},`).join('\n') + '\n    }';
    if (request.headers.length) args.push('headers=' + pairs(request.headers));
    if (request.user) { const [name, ...rest] = request.user.split(':'); args.push(`auth=(${python(name)}, ${python(rest.join(':'))})`); }
    if (request.form) {
      const files = request.form.filter(([, value]) => value.startsWith('@')), fields = request.form.filter(([, value]) => !value.startsWith('@'));
      if (fields.length) args.push('data=' + pairs(fields));
      if (files.length) args.push('files={\n' + files.map(([name, value]) => `        ${python(name)}: open(${python(value.slice(1).split(';')[0])}, "rb"),`).join('\n') + '\n    }');
    } else if (data !== undefined) args.push('json=' + block(toPython(data, 0), '    '));
    else if (request.body !== undefined) args.push(`data=${python(request.body)}${/[^\x00-\x7f]/.test(request.body) ? '.encode()' : ''}`);
    const verb = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].includes(request.method) ? `requests.${request.method.toLowerCase()}(` : `requests.request(\n    ${python(request.method)},`;
    return `import requests\n\nresponse = ${verb}\n    ${args.join(',\n    ')},\n    timeout=30,\n)\nresponse.raise_for_status()\nprint(response.json())`;
  },
  httpie(request) {
    const parts = ['http'];
    if (request.form) parts.push('--multipart');
    if (request.user) parts.push('--auth ' + shell(request.user));
    if (request.body !== undefined) parts.push('--raw ' + shell(request.body));
    parts.push(request.method, shell(request.url), ...request.headers.map(([name, value]) => shell(value ? `${name}:${value}` : name + ';')), ...(request.form ?? []).map(([name, value]) => shell(value.startsWith('@') ? name + value : `${name}=${value}`)));
    return parts.join(' \\\n  ').replace(/^http \\\n {2}(?=(?:[A-Z]+) )/, 'http ');
  },
  curl(request) {
    const parts = [`curl ${request.method === 'HEAD' ? '--head ' : request.method !== 'GET' && !(request.method === 'POST' && request.body !== undefined) ? `--request ${request.method} ` : ''}${shell(request.url)}`];
    if (request.user) parts.push('--user ' + shell(request.user));
    parts.push(...request.headers.map(([name, value]) => '--header ' + shell(`${name}: ${value}`)), ...(request.form ?? []).map(([name, value]) => '--form ' + shell(`${name}=${value}`)));
    if (request.body !== undefined) parts.push('--data-raw ' + shell(request.body));
    return parts.join(' \\\n  ');
  },
};
function toPython(value: unknown, depth: number): string {
  if (value === null) return 'None';
  if (typeof value === 'boolean') return value ? 'True' : 'False';
  if (typeof value !== 'object') return typeof value === 'string' ? python(value) : String(value);
  const pad = '    '.repeat(depth + 1), end = '\n' + '    '.repeat(depth);
  const items = Array.isArray(value) ? value.map((item) => pad + toPython(item, depth + 1)) : Object.entries(value).map(([name, item]) => `${pad}${python(name)}: ${toPython(item, depth + 1)}`);
  const [open, close] = Array.isArray(value) ? '[]' : '{}';
  return items.length ? `${open}\n${items.join(',\n')},${end}${close}` : open + close;
}

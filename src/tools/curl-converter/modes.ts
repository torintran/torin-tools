import { InputError, type Field, type Mode } from '../../shared/quick-tool/types.ts';
import { parseCurl, writers, type HttpRequest } from './http.ts';

const command: Field = { id: 'text', kind: 'area', label: ['curl command', 'Lệnh curl'], placeholder: 'curl https://…', example: "curl -X POST https://api.example.com/orders \\\n  -H 'Content-Type: application/json' \\\n  -H 'Authorization: Bearer TOKEN' \\\n  -d '{\"item\": \"tea\", \"quantity\": 2}'" };
const output = (request: HttpRequest, target: string) => ({ text: writers[target](request), note: request.ignored.length ? [`Not converted: ${[...new Set(request.ignored)].join(', ')}`, `Không chuyển đổi: ${[...new Set(request.ignored)].join(', ')}`] as const : undefined });
const convert = (id: string, target: string): Mode => ({ id, fields: [command], run: (values) => output(parseCurl(values.text), target) });
const target: Field = { id: 'target', kind: 'select', label: ['Convert to', 'Đổi sang'], options: [['fetch', 'JavaScript fetch'], ['axios', 'Axios'], ['python', 'Python requests'], ['httpie', 'HTTPie']] };

export const modes: readonly Mode[] = [
  { id: 'curl-converter', fields: [command, target], run: (values) => output(parseCurl(values.text), values.target) },
  convert('curl-to-fetch', 'fetch'), convert('curl-to-axios', 'axios'), convert('curl-to-python', 'python'), convert('curl-to-httpie', 'httpie'),
  { id: 'curl-command-generator', fields: [{ id: 'url', kind: 'text', label: 'URL', example: 'https://api.example.com/orders' }, { id: 'method', kind: 'select', label: ['Method', 'Phương thức'], options: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].map((name) => [name, name] as const) },
    { ...target, label: ['Output', 'Kết quả'], options: [['curl', 'curl'], ...target.options!] }, { id: 'headers', kind: 'area', optional: true, label: ['Headers', 'Header'], placeholder: 'Content-Type: application/json', example: 'Content-Type: application/json\nAuthorization: Bearer TOKEN' }, { id: 'body', kind: 'area', optional: true, label: ['Body', 'Nội dung'], placeholder: '{"item": "tea"}' }],
  run: (values) => {
    if (!URL.canParse(values.url.trim())) throw new InputError('Enter a full URL, such as https://api.example.com.', 'Hãy nhập URL đầy đủ, ví dụ https://api.example.com.');
    const headers = (values.headers ?? '').split('\n').filter((line) => line.trim()).map((line): [string, string] => {
      const colon = line.indexOf(':');
      if (colon < 1) throw new InputError(`Header “${line.slice(0, 30)}” needs the form Name: value.`, `Header “${line.slice(0, 30)}” phải có dạng Tên: giá trị.`);
      return [line.slice(0, colon).trim(), line.slice(colon + 1).trim()];
    });
    return { text: writers[values.target]({ url: values.url.trim(), method: values.method, headers, body: values.body?.trim() ? values.body : undefined, ignored: [] }) };
  } },
];

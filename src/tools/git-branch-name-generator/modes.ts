import { InputError, type Field, type L, type Mode, type Row } from '../../shared/quick-tool/types.ts';

export const slug = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export function branchName(type: string, ticket: string, title: string, max: number) {
  const words = slug(title);
  if (!words && !ticket.trim()) throw new InputError('The description needs at least one letter or digit.', 'Mô tả cần ít nhất một chữ cái hoặc chữ số.');
  const id = ticket.trim().replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  const prefix = (type ? type + '/' : '') + (id ? id + (words ? '-' : '') : '');
  let tail = words;
  if ((prefix + tail).length > max) {
    tail = words.slice(0, Math.max(0, max - prefix.length));
    if (words[tail.length] !== '-' && tail.includes('-')) tail = tail.slice(0, tail.lastIndexOf('-'));
  }
  return (prefix + tail).replace(/-+$/, '');
}

export function parseGithubUrl(value: string) {
  const text = value.trim().replace(/^git@github\.com:/i, 'https://github.com/').replace(/^ssh:\/\/git@github\.com\//i, 'https://github.com/');
  let url: URL;
  try { url = new URL(/^https?:\/\//i.test(text) ? text : 'https://' + text); } catch { throw new InputError('This is not a GitHub link.', 'Đây không phải liên kết GitHub.'); }
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  let parts: string[];
  try { parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent); } catch { throw new InputError('This is not a GitHub link.', 'Đây không phải liên kết GitHub.'); }
  if (host === 'raw.githubusercontent.com' && parts.length > 3) parts.splice(2, 0, 'blob');
  else if (host !== 'github.com') throw new InputError('This is not a GitHub link.', 'Đây không phải liên kết GitHub.');
  if (parts.length < 2) throw new InputError('The link needs an owner and a repository.', 'Liên kết cần có owner và repository.');
  const [owner, name, kind, ref, ...rest] = parts;
  const file = kind === 'blob' || kind === 'tree';
  return { owner, repo: name.replace(/\.git$/, ''), kind, ref: file ? ref : undefined, path: file ? rest.join('/') : '', number: kind === 'issues' || kind === 'pull' ? ref : undefined, line: /^#L\d+/.test(url.hash) ? url.hash.slice(1) : '' };
}

const types: readonly (readonly [string, L])[] = [['feat', ['feat · new feature', 'feat · tính năng mới']], ['fix', ['fix · bug fix', 'fix · sửa lỗi']], ['docs', ['docs · documentation', 'docs · tài liệu']], ['refactor', ['refactor · no behaviour change', 'refactor · không đổi hành vi']], ['perf', ['perf · performance', 'perf · hiệu năng']],
  ['test', ['test · tests', 'test · kiểm thử']], ['build', ['build · build system', 'build · hệ thống build']], ['ci', ['ci · CI setup', 'ci · cấu hình CI']], ['style', ['style · formatting', 'style · định dạng mã']], ['chore', ['chore · other', 'chore · việc khác']], ['revert', ['revert · undo a commit', 'revert · hoàn tác commit']]];

export const modes: readonly Mode[] = [
  { id: 'git-branch-name-generator', wide: true, fields: [{ id: 'title', kind: 'text', label: ['What is the work?', 'Nội dung công việc'], example: ['Fix login button on Safari', 'Sửa nút đăng nhập trên Safari'] }, { id: 'ticket', kind: 'text', optional: true, label: ['Ticket (optional)', 'Mã ticket (không bắt buộc)'], example: 'APP-123' },
    { id: 'type', kind: 'select', label: ['Prefix', 'Tiền tố'], options: [...['feature', 'fix', 'hotfix', 'chore', 'docs', 'release'].map((type) => [type, type + '/'] as const), ['', ['None', 'Không có']]] }, { id: 'max', kind: 'number', label: ['Longest name', 'Độ dài tối đa'], initial: '60', min: 20, max: 200 }],
  run: (values) => { const name = branchName(values.type, values.ticket ?? '', values.title, Number(values.max)); return { rows: [[['Branch name', 'Tên nhánh'], name], [['Command', 'Lệnh'], 'git switch -c ' + name]] }; } },
  { id: 'conventional-commit-generator', fields: [{ id: 'type', kind: 'select', label: ['Type', 'Loại'], options: types }, { id: 'scope', kind: 'text', optional: true, label: ['Scope (optional)', 'Phạm vi (không bắt buộc)'], example: 'auth' }, { id: 'subject', kind: 'text', label: ['Summary', 'Tóm tắt'], example: 'keep users signed in on Safari' },
    { id: 'body', kind: 'area', optional: true, label: ['Details (optional)', 'Chi tiết (không bắt buộc)'], example: 'The session cookie was dropped after a redirect.' }, { id: 'breaking', kind: 'text', optional: true, label: ['Breaking change (optional)', 'Thay đổi phá vỡ (không bắt buộc)'] }, { id: 'issue', kind: 'text', optional: true, label: ['Closes issue (optional)', 'Đóng issue (không bắt buộc)'], example: '#123' }],
  run: (values) => {
    const scope = values.scope?.trim().replace(/[()\s]+/g, '-').replace(/^-|-$/g, '');
    const breaking = values.breaking?.trim(), issue = values.issue?.trim();
    const head = `${values.type}${scope ? `(${scope})` : ''}${breaking ? '!' : ''}: ${values.subject.trim().replace(/\.$/, '')}`;
    const footer = [breaking && 'BREAKING CHANGE: ' + breaking, issue && 'Closes ' + (/^\d+$/.test(issue) ? '#' + issue : issue)].filter(Boolean).join('\n');
    return { text: [head, values.body?.trim(), footer].filter(Boolean).join('\n\n'), note: head.length > 72 ? [`The first line has ${head.length} characters; 72 or fewer is easier to read.`, `Dòng đầu có ${head.length} ký tự, nên giữ tối đa 72.`] : undefined };
  } },
  { id: 'github-url-parser', wide: true, fields: [{ id: 'github', kind: 'text', label: ['GitHub link', 'Liên kết GitHub'], example: 'https://github.com/torintran/torin-tools/blob/main/README.md#L10' }], run: (values) => {
    const { owner, repo, kind, ref, path, number, line } = parseGithubUrl(values.github);
    const base = `https://github.com/${owner}/${repo}`, encoded = path.split('/').map(encodeURIComponent).join('/');
    const rows: (Row | false | undefined | '')[] = [[['Owner', 'Chủ sở hữu'], owner], [['Repository', 'Repository'], repo], ref && [['Branch, tag or commit', 'Nhánh, tag hoặc commit'], ref], path && [['Path', 'Đường dẫn'], path], line && [['Lines', 'Dòng'], line], number && [[kind === 'pull' ? 'Pull request' : 'Issue', kind === 'pull' ? 'Pull request' : 'Issue'], '#' + number],
      kind === 'blob' && ref && path && [['Raw file', 'Tệp gốc'], `https://raw.githubusercontent.com/${owner}/${repo}/${ref}/${encoded}`], [['Clone (HTTPS)', 'Clone (HTTPS)'], base + '.git'], [['Clone (SSH)', 'Clone (SSH)'], `git@github.com:${owner}/${repo}.git`], [['ZIP download', 'Tải ZIP'], `${base}/archive/${ref ?? 'HEAD'}.zip`]];
    return { rows: rows.filter((row): row is Row => Boolean(row)), note: ref ? ['A branch name that contains “/” cannot be told apart from the path.', 'Không phân biệt được tên nhánh có dấu “/” với đường dẫn.'] : undefined };
  } },
];

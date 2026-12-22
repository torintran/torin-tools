import { InputError, type Mode } from '../../shared/quick-tool/types.ts';

const parts: readonly (readonly [id: string, name: string, lines: string])[] = [
  ['node', 'Node.js', 'node_modules/\nnpm-debug.log*\nyarn-error.log*\n.pnpm-debug.log*\n.npm/\n.yarn/*\n!.yarn/patches\n!.yarn/plugins\n!.yarn/releases\n*.tsbuildinfo\ncoverage/'],
  ['web', 'Web build (Vite, Next.js, Nuxt)', 'dist/\nbuild/\n.next/\nout/\n.nuxt/\n.output/\n.cache/\n.vite/\n.svelte-kit/'],
  ['python', 'Python', '__pycache__/\n*.py[cod]\n.venv/\nvenv/\n*.egg-info/\n.pytest_cache/\n.mypy_cache/\n.ruff_cache/\n.ipynb_checkpoints/\n.coverage\nhtmlcov/'],
  ['java', 'Java (Maven, Gradle)', '*.class\n*.jar\n!gradle/wrapper/gradle-wrapper.jar\ntarget/\n.gradle/\nbuild/\nhs_err_pid*'],
  ['dotnet', '.NET', '[Bb]in/\n[Oo]bj/\n*.user\n*.suo\n.vs/\nTestResults/\nartifacts/'],
  ['go', 'Go', '*.exe\n*.test\n*.out\nvendor/\ngo.work\ngo.work.sum'],
  ['rust', 'Rust', 'target/\n**/*.rs.bk'],
  ['php', 'PHP (Composer, Laravel)', '/vendor/\n.phpunit.result.cache\n/public/storage\n/storage/*.key'],
  ['ruby', 'Ruby', '*.gem\n/.bundle/\n/vendor/bundle/\n/log/*\n/tmp/*'],
  ['android', 'Android', '*.apk\n*.aab\n.gradle/\nlocal.properties\n.cxx/\ncaptures/\n*.jks\n*.keystore'],
  ['ios', 'iOS (Xcode, CocoaPods)', 'DerivedData/\nxcuserdata/\n*.xcuserstate\n*.ipa\nPods/'],
  ['terraform', 'Terraform', '.terraform/\n*.tfstate\n*.tfstate.*\n*.tfvars\ncrash.log'],
  ['env', 'Secrets and .env', '.env\n.env.*\n!.env.example\n*.pem\n*.key'],
  ['macos', 'macOS', '.DS_Store\n._*\n.Spotlight-V100\n.Trashes'],
  ['windows', 'Windows', 'Thumbs.db\nDesktop.ini\n$RECYCLE.BIN/'],
  ['linux', 'Linux', '*~\n.directory\n.Trash-*'],
  ['vscode', 'VS Code', '.vscode/*\n!.vscode/settings.json\n!.vscode/extensions.json\n!.vscode/launch.json'],
  ['jetbrains', 'JetBrains', '.idea/\n*.iml'],
];
const chosen = new Set(['node', 'web', 'env', 'macos']);
export const modes: readonly Mode[] = [{ id: 'gitignore-generator', generate: true, live: true, fields: [...parts.map(([id, label]) => ({ id, label, kind: 'check' as const, initial: chosen.has(id) ? '1' : '0' })), { id: 'extra', kind: 'text', optional: true, label: ['Also ignore', 'Bỏ qua thêm'], placeholder: '*.log, tmp/' }],
  run: (values) => {
    const seen = new Set<string>();
    const blocks = parts.filter(([id]) => values[id] === '1').map(([, name, lines]) => `# ${name}\n` + lines.split('\n').filter((line) => !seen.has(line) && seen.add(line)).join('\n'));
    const extra = (values.extra ?? '').split(',').map((line) => line.trim()).filter(Boolean);
    if (extra.length) blocks.push('# Project\n' + extra.join('\n'));
    if (!blocks.length) throw new InputError('Choose at least one item.', 'Hãy chọn ít nhất một mục.');
    return { text: blocks.join('\n\n') + '\n', file: { name: '.gitignore', type: 'text/plain;charset=utf-8' }, note: ['Files Git already tracks stay tracked; run git rm --cached to drop them.', 'Tệp Git đang theo dõi vẫn được theo dõi; dùng git rm --cached để bỏ.'] };
  } }];

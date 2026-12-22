import { InputError, type Field, type Mode } from '../../shared/quick-tool/types.ts';

export type Version = { major: bigint; minor: bigint; patch: bigint; pre: string[]; build: string };
/** SemVer 2.0.0 §2, 9, 10; a leading `v` is accepted, as in Git tags. */
export function parseVersion(value: string): Version {
  const match = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/.exec(value.trim());
  if (!match) throw new InputError(`“${value.trim().slice(0, 40)}” is not a semantic version such as 1.4.2.`, `“${value.trim().slice(0, 40)}” không phải phiên bản SemVer, ví dụ 1.4.2.`);
  return { major: BigInt(match[1]), minor: BigInt(match[2]), patch: BigInt(match[3]), pre: match[4]?.split('.') ?? [], build: match[5] ?? '' };
}
/** Precedence of §11: -1, 0 or 1. Build metadata is ignored. */
export function compareVersions(a: Version, b: Version): number {
  for (const key of ['major', 'minor', 'patch'] as const) if (a[key] !== b[key]) return a[key] < b[key] ? -1 : 1;
  if (!a.pre.length || !b.pre.length) return Number(!a.pre.length) - Number(!b.pre.length);
  for (let index = 0; index < Math.max(a.pre.length, b.pre.length); index++) {
    const [x, y] = [a.pre[index], b.pre[index]];
    if (x === undefined || y === undefined) return x === undefined ? -1 : 1;
    if (x === y) continue;
    const [xNumber, yNumber] = [/^\d+$/.test(x), /^\d+$/.test(y)];
    if (xNumber && yNumber) return BigInt(x) < BigInt(y) ? -1 : 1;
    if (xNumber !== yNumber) return xNumber ? -1 : 1;
    return x < y ? -1 : 1;
  }
  return 0;
}
const version = (id: string, label: Field['label'], example: string, optional = false): Field => ({ id, kind: 'text', label, example, optional });

export const modes: readonly Mode[] = [{ id: 'semver-calculator', wide: true, fields: [version('version', ['Version', 'Phiên bản'], '1.4.2-beta.1'), version('other', ['Compare with (optional)', 'So sánh với (không bắt buộc)'], '1.4.2', true)], run: (values, { t }) => {
  const current = parseVersion(values.version);
  const { major, minor, patch, pre, build } = current;
  const comparison = values.other?.trim() ? compareVersions(current, parseVersion(values.other)) : undefined;
  // As npm does: bumping a pre-release first drops the suffix when it already belongs to that release.
  const next = { major: pre.length && !minor && !patch ? major : major + 1n, minor: pre.length && !patch ? minor : minor + 1n, patch: pre.length ? patch : patch + 1n };
  return { rows: [
    ...(comparison === undefined ? [] : [[['Comparison', 'So sánh'], values.version.trim() + ' ' + ['<', '=', '>'][comparison + 1] + ' ' + values.other.trim() + ' · ' + t(comparison < 0 ? ['older', 'cũ hơn'] : comparison ? ['newer', 'mới hơn'] : ['same precedence', 'ngang nhau'])] as const]),
    [['Next patch', 'Bản patch tiếp theo'], `${major}.${minor}.${next.patch}`], [['Next minor', 'Bản minor tiếp theo'], `${major}.${next.minor}.0`], [['Next major', 'Bản major tiếp theo'], `${next.major}.0.0`],
    [['Pre-release', 'Pre-release'], pre.join('.') || '–'], [['Build', 'Build'], build || '–'],
  ] };
} }];

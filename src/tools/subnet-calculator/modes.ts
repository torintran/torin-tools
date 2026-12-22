import { InputError, type Field, type Mode } from '../../shared/quick-tool/types.ts';

const badIp = () => new InputError('Enter an IPv4 address such as 192.168.1.10.', 'Hãy nhập địa chỉ IPv4, ví dụ 192.168.1.10.');
export function parseIpv4(value: string): number {
  const parts = value.trim().split('.');
  // Leading zeros are refused: some systems read them as octal.
  if (parts.length !== 4 || parts.some((part) => !/^(?:0|[1-9]\d{0,2})$/.test(part) || Number(part) > 255)) throw badIp();
  return parts.reduce((total, part) => total * 256 + Number(part), 0);
}
export const formatIpv4 = (value: number) => [24, 16, 8, 0].map((shift) => Math.floor(value / 2 ** shift) % 256).join('.');
const size = (prefix: number) => 2 ** (32 - prefix);

/** `10.0.0.1/24` or `10.0.0.1 255.255.255.0`; a bare address is a /32. */
export function parseCidr(value: string) {
  const [address, suffix = '32', extra] = value.trim().split(/\s*\/\s*|\s+/);
  if (extra !== undefined) throw badIp();
  const ip = parseIpv4(address);
  let prefix = Number(suffix);
  if (suffix.includes('.')) {
    const mask = parseIpv4(suffix);
    prefix = mask.toString(2).padStart(32, '0').replace(/0+$/, '').length;
    if (mask !== 2 ** 32 - size(prefix)) throw new InputError('The subnet mask must be a run of ones followed by zeros.', 'Subnet mask phải là dãy bit 1 rồi đến bit 0.');
  } else if (!/^\d{1,2}$/.test(suffix) || prefix > 32) throw new InputError('The prefix must be 0–32.', 'Prefix phải trong khoảng 0–32.');
  return { ip, prefix, network: ip - ip % size(prefix) };
}

/** The smallest list of CIDR blocks that covers exactly first–last. */
export function rangeToCidrs(first: number, last: number) {
  if (first > last) throw new InputError('The first address must not be after the last.', 'Địa chỉ đầu không được lớn hơn địa chỉ cuối.');
  const blocks: string[] = [];
  let start = first;
  while (start <= last) {
    let prefix = 32;
    while (prefix > 0 && start % size(prefix - 1) === 0 && start + size(prefix - 1) - 1 <= last) prefix--;
    blocks.push(formatIpv4(start) + '/' + prefix);
    start += size(prefix);
  }
  return blocks;
}

export function parseIpv6(value: string): bigint {
  const bad = new InputError('Enter an IPv6 address such as 2001:db8::1.', 'Hãy nhập địa chỉ IPv6, ví dụ 2001:db8::1.');
  let text = value.trim().replace(/^\[|\]$/g, '').replace(/%.*$/, '').toLowerCase();
  const embedded = /^(.*:)(\d+\.\d+\.\d+\.\d+)$/.exec(text);
  if (embedded) { const v4 = parseIpv4(embedded[2]); text = embedded[1] + Math.floor(v4 / 65536).toString(16) + ':' + (v4 % 65536).toString(16); }
  const halves = text.split('::');
  if (halves.length > 2) throw bad;
  const [head, tail] = halves.map((half) => half ? half.split(':') : []);
  const missing = 8 - head.length - (tail?.length ?? 0);
  if (tail ? missing < 1 : missing !== 0) throw bad;
  const groups = tail ? [...head, ...Array<string>(missing).fill('0'), ...tail] : head;
  if (groups.some((group) => !/^[0-9a-f]{1,4}$/.test(group))) throw bad;
  return BigInt('0x' + groups.map((group) => group.padStart(4, '0')).join(''));
}
export const expandIpv6 = (value: bigint) => value.toString(16).padStart(32, '0').match(/.{4}/g)!.join(':');
/** RFC 5952: lowercase, no leading zeros, the longest run of two or more zero groups (the first on a tie) as `::`. */
export function compressIpv6(value: bigint) {
  const groups = expandIpv6(value).split(':').map((group) => group.replace(/^0+(?=.)/, ''));
  let best = { start: -1, length: 1 };
  for (let start = 0; start < 8; start++) {
    let length = 0;
    while (groups[start + length] === '0') length++;
    if (length > best.length) best = { start, length };
  }
  if (best.start < 0) return groups.join(':');
  return groups.slice(0, best.start).join(':') + '::' + groups.slice(best.start + best.length).join(':');
}
const ipv6Kinds: readonly (readonly [string, readonly [string, string]])[] = [
  ['::/128', ['Unspecified', 'Không xác định']], ['::1/128', ['Loopback', 'Loopback']], ['::ffff:0:0/96', ['IPv4-mapped', 'Ánh xạ IPv4']], ['64:ff9b::/96', ['NAT64', 'NAT64']], ['2001:db8::/32', ['Documentation', 'Dành cho tài liệu']],
  ['fc00::/7', ['Unique local (private)', 'Nội bộ (ULA)']], ['fe80::/10', ['Link-local', 'Link-local']], ['ff00::/8', ['Multicast', 'Multicast']], ['2000::/3', ['Global unicast', 'Unicast toàn cầu']],
];
const ipv4Kinds: readonly (readonly [string, readonly [string, string]])[] = [
  ['0.0.0.0/8', ['This network', 'Mạng hiện tại']], ['10.0.0.0/8', ['Private', 'Nội bộ']], ['100.64.0.0/10', ['Shared (CGNAT)', 'Dùng chung (CGNAT)']], ['127.0.0.0/8', ['Loopback', 'Loopback']], ['169.254.0.0/16', ['Link-local', 'Link-local']],
  ['172.16.0.0/12', ['Private', 'Nội bộ']], ['192.0.2.0/24', ['Documentation', 'Dành cho tài liệu']], ['192.168.0.0/16', ['Private', 'Nội bộ']], ['198.18.0.0/15', ['Benchmarking', 'Đo kiểm']], ['198.51.100.0/24', ['Documentation', 'Dành cho tài liệu']],
  ['203.0.113.0/24', ['Documentation', 'Dành cho tài liệu']], ['224.0.0.0/4', ['Multicast', 'Multicast']], ['240.0.0.0/4', ['Reserved', 'Dành riêng']],
];
export function ipv4Kind(ip: number) {
  return ipv4Kinds.find(([cidr]) => { const { network, prefix } = parseCidr(cidr); return ip >= network && ip < network + size(prefix); })?.[1] ?? ['Public', 'Công cộng'] as const;
}
export function parseIpv6Cidr(value: string) {
  const [address, suffix = '128', extra] = value.trim().split('/');
  const prefix = Number(suffix);
  if (extra !== undefined || !/^\d{1,3}$/.test(suffix.trim()) || prefix > 128) throw new InputError('The prefix must be 0–128.', 'Prefix phải trong khoảng 0–128.');
  const ip = parseIpv6(address), hosts = 1n << BigInt(128 - prefix);
  const network = ip - ip % hosts;
  return { ip, prefix, network, last: network + hosts - 1n, hosts };
}

const cidr = (example: string): Field => ({ id: 'cidr', kind: 'text', label: ['IP address / prefix', 'Địa chỉ IP / prefix'], example, hint: ['A mask works too: 192.168.1.10 255.255.255.0', 'Có thể dùng mask: 192.168.1.10 255.255.255.0'] });

export const modes: readonly Mode[] = [
  { id: 'subnet-calculator', wide: true, fields: [cidr('192.168.1.10/26')], run: (values, { num, t }) => {
    const { ip, prefix, network } = parseCidr(values.cidr);
    const total = size(prefix), last = network + total - 1;
    // RFC 3021: both addresses of a /31 are usable; a /32 is a single host.
    const [first, end] = prefix >= 31 ? [network, last] : [network + 1, last - 1];
    return { rows: [[['Network', 'Mạng'], formatIpv4(network) + '/' + prefix], [['Usable host range', 'Dải host dùng được'], formatIpv4(first) + ' – ' + formatIpv4(end)], [['Usable hosts', 'Số host dùng được'], num(end - first + 1)],
      ...(prefix < 31 ? [[['Broadcast', 'Broadcast'], formatIpv4(last)] as const] : []), [['Subnet mask', 'Subnet mask'], formatIpv4(2 ** 32 - total)], [['Wildcard mask', 'Wildcard mask'], formatIpv4(total - 1)],
      [['Total addresses', 'Tổng số địa chỉ'], num(total)], [['Address type', 'Loại địa chỉ'], t(ipv4Kind(ip))]] };
  } },
  { id: 'subnet-splitter', wide: true, fields: [cidr('10.0.0.0/22'), { id: 'prefix', kind: 'number', label: ['New prefix', 'Prefix mới'], example: '24', min: 0, max: 32 }], run: (values) => {
    const { network, prefix } = parseCidr(values.cidr), next = Number(values.prefix);
    if (!Number.isInteger(next) || next < prefix) throw new InputError(`The new prefix must be ${prefix}–32.`, `Prefix mới phải trong khoảng ${prefix}–32.`);
    const count = 2 ** (next - prefix);
    if (count > 4096) throw new InputError('That makes more than 4,096 subnets. Choose a smaller prefix.', 'Sẽ có hơn 4.096 mạng con. Hãy chọn prefix nhỏ hơn.');
    return { table: { head: [['Subnet', 'Mạng con'], ['First address', 'Địa chỉ đầu'], ['Last address', 'Địa chỉ cuối']], rows: Array.from({ length: count }, (_, index) => { const start = network + index * size(next); return [formatIpv4(start) + '/' + next, formatIpv4(start), formatIpv4(start + size(next) - 1)]; }) } };
  } },
  { id: 'ip-range-to-cidr', fields: [{ id: 'first', kind: 'text', label: ['First address', 'Địa chỉ đầu'], example: '192.168.1.10' }, { id: 'last', kind: 'text', label: ['Last address', 'Địa chỉ cuối'], example: '192.168.1.200' }], wide: true,
    run: (values) => ({ table: { head: ['CIDR', ['First address', 'Địa chỉ đầu'], ['Last address', 'Địa chỉ cuối']], rows: rangeToCidrs(parseIpv4(values.first), parseIpv4(values.last)).map((block) => { const { network, prefix } = parseCidr(block); return [block, formatIpv4(network), formatIpv4(network + size(prefix) - 1)]; }) } }) },
  { id: 'ip-address-converter', wide: true, fields: [{ id: 'address', kind: 'text', label: ['IPv4 address, integer or hex', 'Địa chỉ IPv4, số nguyên hoặc hex'], example: '192.168.1.10' }], run: (values, { t }) => {
    const text = values.address.trim();
    const ip = /^(?:\d+|0x[0-9a-f]+)$/i.test(text) ? Number(text) : parseIpv4(text);
    if (ip > 2 ** 32 - 1) throw badIp();
    const hex = ip.toString(16).toUpperCase().padStart(8, '0');
    return { rows: [['IPv4', formatIpv4(ip)], [['Integer', 'Số nguyên'], String(ip)], ['Hex', '0x' + hex], [['Binary', 'Nhị phân'], ip.toString(2).padStart(32, '0').match(/.{8}/g)!.join('.')], [['IPv4-mapped IPv6', 'IPv6 ánh xạ IPv4'], '::ffff:' + formatIpv4(ip)],
      [['Reverse DNS', 'DNS ngược'], formatIpv4(ip).split('.').reverse().join('.') + '.in-addr.arpa'], [['Address type', 'Loại địa chỉ'], t(ipv4Kind(ip))]] };
  } },
  { id: 'ipv6-calculator', wide: true, fields: [{ id: 'cidr6', kind: 'text', label: ['IPv6 address / prefix', 'Địa chỉ IPv6 / prefix'], example: '2001:db8:0:0:1::1/64' }], run: (values, { t }) => {
    const { ip, prefix, network, last, hosts } = parseIpv6Cidr(values.cidr6);
    const kind = ipv6Kinds.find(([block]) => { const range = parseIpv6Cidr(block); return ip >= range.network && ip <= range.last; })?.[1] ?? ['Reserved', 'Dành riêng'] as const;
    return { rows: [[['Compressed', 'Rút gọn'], compressIpv6(ip)], [['Expanded', 'Đầy đủ'], expandIpv6(ip)], [['Network', 'Mạng'], compressIpv6(network) + '/' + prefix], [['First address', 'Địa chỉ đầu'], compressIpv6(network)], [['Last address', 'Địa chỉ cuối'], compressIpv6(last)],
      [['Addresses', 'Số địa chỉ'], prefix >= 64 ? hosts.toString() : `2^${128 - prefix}`], [['Address type', 'Loại địa chỉ'], t(kind)], [['Reverse DNS', 'DNS ngược'], [...expandIpv6(ip).replaceAll(':', '')].reverse().join('.') + '.ip6.arpa']] };
  } },
];

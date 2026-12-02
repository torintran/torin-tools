import { Fingerprint } from 'lucide-react';
import type { ToolDefinition } from '../../app/tool.ts';

export default {
  id: 'hash-generator',
  nameKey: 'hash.name',
  groupKey: 'groups.security',
  descriptionKey: 'hash.description',
  keywords: [
    'hash', 'md5', 'sha1', 'sha-1', 'sha256', 'sha-256', 'sha512', 'sha384', 'sha224', 'sha3', 'hmac', 'checksum',
    'digest', 'file hash', 'băm', 'mã băm', 'kiểm tra tệp', 'tổng kiểm',
  ],
  icon: Fingerprint,
  dataFlow: 'local',
  actions: { hash: 'hash.action.hash', hmac: 'hash.action.hmac' },
  load: () => import('./view.tsx'),
} satisfies ToolDefinition;

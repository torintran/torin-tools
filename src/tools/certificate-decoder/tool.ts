import { FileBadge } from 'lucide-react';
import type { ToolDefinition } from '../../app/tool.ts';

export default {
  id: 'certificate-decoder',
  nameKey: 'cert.name',
  groupKey: 'groups.security',
  descriptionKey: 'cert.description',
  keywords: [
    'x509', 'x.509', 'certificate', 'ssl', 'tls', 'pem', 'crt', 'cer', 'der', 'decoder', 'viewer', 'chain',
    'expiry', 'expiration', 'fingerprint', 'san', 'chứng chỉ', 'hết hạn', 'giải mã',
  ],
  icon: FileBadge,
  dataFlow: 'local',
  actions: { decode: 'cert.action.decode' },
  load: () => import('./view.tsx'),
} satisfies ToolDefinition;

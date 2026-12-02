import { FileSearch } from 'lucide-react';
import type { ToolDefinition } from '../../app/tool.ts';

export default {
  id: 'csr-decoder',
  nameKey: 'csrDecoder.name',
  groupKey: 'groups.converters',
  descriptionKey: 'csrDecoder.description',
  keywords: ['csr', 'csr decoder', 'decode csr', 'csr checker', 'check csr', 'decode', 'decoder', 'inspect', 'pkcs10', 'pem', 'der', 'san', 'certificate request', 'openssl req', 'xem', 'đọc csr', 'kiểm tra csr', 'giải mã', 'chứng chỉ'],
  icon: FileSearch,
  dataFlow: 'local',
  actions: { decode: 'csrDecoder.action.decode' },
  load: () => import('./view.tsx'),
} satisfies ToolDefinition;

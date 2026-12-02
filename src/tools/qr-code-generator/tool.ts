import { QrCode } from 'lucide-react';
import type { ToolDefinition } from '../../app/tool.ts';

export default {
  id: 'qr-code-generator',
  nameKey: 'qr.name',
  groupKey: 'groups.generators',
  descriptionKey: 'qr.description',
  keywords: ['qr code', 'qr generator', 'qr code generator', 'barcode', 'url to qr', 'png', 'svg', 'mã qr', 'tạo mã qr'],
  icon: QrCode,
  dataFlow: 'local',
  actions: { generate: 'qr.downloadPng' },
  load: () => import('./view.tsx'),
} satisfies ToolDefinition;

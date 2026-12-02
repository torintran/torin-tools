import { KeyRound } from 'lucide-react';
import type { ToolDefinition } from '../../app/tool.ts';

export default {
  id: 'password-generator',
  nameKey: 'password.name',
  groupKey: 'groups.security',
  descriptionKey: 'password.description',
  keywords: [
    'password', 'passphrase', 'random', 'strong password', 'generator', 'api key', 'secret', 'token', 'random string',
    'mật khẩu', 'ngẫu nhiên', 'chuỗi ngẫu nhiên', 'khóa api',
  ],
  icon: KeyRound,
  dataFlow: 'local',
  actions: { password: 'password.action.password', token: 'password.action.token' },
  load: () => import('./view.tsx'),
} satisfies ToolDefinition;

import { Tabs } from '@mantine/core';
import { useState } from 'react';
import { useRestoreRequest } from '../../app/history/react.ts';
import { useT } from '../../i18n/context.tsx';
import { JwtDecoder } from './decoder.tsx';
import { JwtEncoder } from './encoder.tsx';

export default function Jwt() {
  const t = useT();
  const [tab, setTab] = useState<string | null>('decode');
  // A signed token restores on the Sign tab, a decoded or verified one on Decode.
  useRestoreRequest('jwt', (entry) => setTab(entry.action === 'sign' ? 'sign' : 'decode'));
  return <Tabs value={tab} onChange={setTab} variant="pills" keepMounted={false}>
    <Tabs.List className="segmented tool-switcher" aria-label={t('jwt.operation')}>
      <Tabs.Tab value="decode">{t('jwt.tab.decode')}</Tabs.Tab>
      <Tabs.Tab value="sign">{t('jwt.tab.sign')}</Tabs.Tab>
    </Tabs.List>
    <Tabs.Panel value="decode"><JwtDecoder /></Tabs.Panel>
    <Tabs.Panel value="sign"><JwtEncoder /></Tabs.Panel>
  </Tabs>;
}

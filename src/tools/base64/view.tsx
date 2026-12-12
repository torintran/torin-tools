import { Tabs } from '@mantine/core';
import { useState } from 'react';
import { useRestoreRequest } from '../../app/history/react.ts';
import { useT } from '../../i18n/context.tsx';
import { ToolNote } from '../../shared/tool-note.tsx';
import { Base64File } from './file.tsx';
import { Base64Text } from './text.tsx';

export default function Base64() {
  const t = useT();
  const [tab, setTab] = useState<string | null>('text');
  // Only the text tab keeps history (file bytes are never saved), so a restore opens it.
  useRestoreRequest('base64', () => setTab('text'));
  return <Tabs value={tab} onChange={setTab} variant="pills" keepMounted={false}>
    <Tabs.List className="segmented tool-switcher" aria-label={t('base64.source')}>
      <Tabs.Tab value="text">{t('base64.tab.text')}</Tabs.Tab>
      <Tabs.Tab value="file">{t('base64.tab.file')}</Tabs.Tab>
    </Tabs.List>
    <ToolNote>{t('base64.note')}</ToolNote>
    <Tabs.Panel value="text"><Base64Text /></Tabs.Panel>
    <Tabs.Panel value="file"><Base64File /></Tabs.Panel>
  </Tabs>;
}

import { Button, CloseButton, Paper } from '@mantine/core';
import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useT } from '../i18n/context.tsx';
import { applyUpdate, useUpdateState } from './sw-update.ts';

/**
 * "New version available" notice. The page never reloads by itself: the user picks the moment, and their
 * pending history is saved first. Dismissing it keeps the current version until the next visit.
 */
export function UpdatePrompt() {
  const t = useT();
  const update = useUpdateState();
  const [dismissed, setDismissed] = useState(false);
  const [reloading, setReloading] = useState(false);
  if (!update.ready || dismissed) return null;

  return <Paper role="status" aria-live="polite" className="update-prompt" withBorder shadow="md">
    <p className="update-prompt-text">
      {update.version ? t('updates.ready', { version: update.version }) : t('updates.readyGeneric')}
    </p>
    <div className="update-prompt-actions">
      <Button type="button" variant="filled" size="compact-md" disabled={reloading}
        leftSection={<RefreshCw size={16} aria-hidden="true" />}
        onClick={() => { setReloading(true); void applyUpdate(); }}>
        {t('updates.reload')}
      </Button>
      <CloseButton aria-label={t('updates.later')} title={t('updates.later')} onClick={() => setDismissed(true)} />
    </div>
  </Paper>;
}

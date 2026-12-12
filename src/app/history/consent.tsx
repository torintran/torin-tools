import '@mantine/core/styles/Modal.css';
import { Button, Modal } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useLocale, useT } from '../../i18n/context.tsx';
import { routeHref } from '../router.ts';
import { setHistoryEnabled, useHistorySettings } from './react.ts';

/** Wait after the first render so the tool shows before the question. */
const delayMs = 800;

function storageAvailable() {
  try { return Boolean(window.localStorage); } catch { return false; }
}

/**
 * First-visit question: history stays off until the user picks Enable. Both answers are remembered so the
 * question is not asked again. Not shown under browser automation (navigator.webdriver), so automated
 * tests see the page itself; tests/browser/history.spec.ts covers the dialog.
 */
export function HistoryConsent() {
  const t = useT();
  const { locale } = useLocale();
  const { asked } = useHistorySettings();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (asked || navigator.webdriver || !storageAvailable()) return;
    const timer = setTimeout(() => setOpen(true), delayMs);
    return () => clearTimeout(timer);
  }, [asked]);

  function answer(enabled: boolean) {
    setOpen(false);
    void setHistoryEnabled(enabled);
  }

  return <Modal opened={open && !asked} onClose={() => answer(false)} title={t('history.consent.title')}
    centered size="md" zIndex={420} classNames={{ title: 'consent-title' }}>
    <p className="consent-body">{t('history.consent.body')}</p>
    <p className="consent-link"><a href={routeHref('about', locale)}>{t('history.consent.privacy')}</a></p>
    <div className="actions consent-actions">
      <Button type="button" variant="filled" onClick={() => answer(true)}>{t('history.consent.enable')}</Button>
      <Button type="button" variant="subtle" onClick={() => answer(false)}>{t('history.consent.later')}</Button>
    </div>
  </Modal>;
}

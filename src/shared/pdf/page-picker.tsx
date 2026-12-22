import { ActionIcon } from '@mantine/core';
import { ArrowLeft, ArrowRight, Copy, RotateCw, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useT } from '../../i18n/context.tsx';
import { formatOrder, formatPages, parseOrder, parsePages } from './pages.ts';
import { drawPage, readPdf } from './render.ts';

/** Small picture of a page, drawn when it scrolls into view. */
function Thumbnail({ file, page, turn = 0 }: { file: File; page: number; turn?: number }) {
  const holder = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let gone = false;
    const node = holder.current!, watcher = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      watcher.disconnect();
      void drawPage(file, page, .3).then(({ canvas }) => { if (!gone) { canvas.setAttribute('aria-hidden', 'true'); node.replaceChildren(canvas); } }).catch(() => {});
    }, { rootMargin: '200px' });
    watcher.observe(node);
    return () => { gone = true; watcher.disconnect(); };
  }, [file, page]);
  return <span ref={holder} className="page-thumb" style={{ transform: `rotate(${turn}deg)` }} />;
}
/**
 * Pages of a PDF as pictures. `select`: press pages to put them in the text field. `arrange`: move, turn,
 * copy and remove pages. Both only write the field's text, which can also be typed.
 */
export default function PagePicker({ file, value, arrange, onChange }: { file: File; value: string; arrange: boolean; onChange: (value: string) => void }) {
  const t = useT();
  const [count, setCount] = useState(0);
  useEffect(() => {
    let gone = false;
    setCount(0);
    readPdf(file).then(({ numPages }) => { if (!gone) setCount(numPages); }, () => {});
    return () => { gone = true; };
  }, [file]);
  if (!count) return null;
  if (!arrange) {
    let chosen: number[] = [];
    try { chosen = value.trim() ? parsePages(value, count) : []; } catch { /* Shown under the field. */ }
    const toggle = (page: number) => onChange(formatPages(chosen.includes(page) ? chosen.filter((item) => item !== page) : [...new Set([...chosen, page])].sort((a, b) => a - b)));
    return <div className="page-grid" role="group" aria-label={t('files.pages')}>{Array.from({ length: count }, (_, page) => <button key={page} type="button" className="page-card" aria-pressed={chosen.includes(page)} aria-label={t('files.page', { page: page + 1 })} onClick={() => toggle(page)}>
      <Thumbnail file={file} page={page} /><span aria-hidden="true">{page + 1}</span></button>)}</div>;
  }
  let order: ReturnType<typeof parseOrder>;
  try { order = parseOrder(value, count); } catch { return null; }
  const set = (next: typeof order) => { if (next.length) onChange(formatOrder(next)); };
  const move = (at: number, by: number) => { const next = [...order]; [next[at], next[at + by]] = [next[at + by], next[at]]; set(next); };
  return <ol className="page-grid is-arranged" aria-label={t('files.pages')}>{order.map(({ page, turn }, at) => <li key={at + '-' + page} className="page-card">
    <Thumbnail file={file} page={page} turn={turn} /><span>{t('files.page', { page: page + 1 })}</span>
    <span className="page-actions">
      <ActionIcon type="button" variant="subtle" disabled={at === 0} aria-label={t('files.pageLeft', { page: page + 1 })} onClick={() => move(at, -1)}><ArrowLeft size={16} aria-hidden="true" /></ActionIcon>
      <ActionIcon type="button" variant="subtle" disabled={at === order.length - 1} aria-label={t('files.pageRight', { page: page + 1 })} onClick={() => move(at, 1)}><ArrowRight size={16} aria-hidden="true" /></ActionIcon>
      <ActionIcon type="button" variant="subtle" aria-label={t('files.pageTurn', { page: page + 1 })} onClick={() => set(order.map((item, index) => index === at ? { page, turn: (turn + 90) % 360 } : item))}><RotateCw size={16} aria-hidden="true" /></ActionIcon>
      <ActionIcon type="button" variant="subtle" aria-label={t('files.pageCopy', { page: page + 1 })} onClick={() => set([...order.slice(0, at + 1), { page, turn }, ...order.slice(at + 1)])}><Copy size={16} aria-hidden="true" /></ActionIcon>
      <ActionIcon type="button" variant="subtle" disabled={order.length === 1} aria-label={t('files.pageRemove', { page: page + 1 })} onClick={() => set(order.filter((_, index) => index !== at))}><Trash2 size={16} aria-hidden="true" /></ActionIcon>
    </span></li>)}</ol>;
}

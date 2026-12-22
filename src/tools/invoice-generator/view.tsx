import { Button, Paper, Select, Textarea, TextInput } from '@mantine/core';
import { ImagePlus, Plus, Printer, Trash2 } from 'lucide-react';
import { useContext, useEffect, useRef, useState } from 'react';
import { useIdleHistory, useToolHistory } from '../../app/history/react.ts';
import { replaceRoute } from '../../app/router.ts';
import { ToolPresetContext } from '../../app/url-options.ts';
import { useLocale, useT } from '../../i18n/context.tsx';
import type { EntryId } from '../../i18n/messages/entries.ts';
import { ExampleButton } from '../../shared/example-button.tsx';
import { entryNameKey } from '../../shared/quick-tool/define.ts';
import { InputError, pick, type L } from '../../shared/quick-tool/types.ts';
import { ToolError } from '../../shared/tool-feedback.tsx';
import { currencies, emptyItem, formatMoney, kinds, totals, type Draft, type Item } from './document.ts';

const today = () => { const now = new Date(); return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10); };
const blank = (number: string): Draft => ({ from: '', to: '', number, date: today(), due: '', currency: 'USD', items: [emptyItem], discount: '', tax: '', shipping: '', paid: '', note: '' });

export default function InvoiceGenerator() {
  const t = useT();
  const { locale } = useLocale();
  const say = (label: L) => pick(label, locale);
  const preset = useContext(ToolPresetContext).mode;
  const kind = kinds.find(({ id }) => id === preset) ?? kinds[0];
  const [draft, setDraft] = useState(() => blank(''));
  const [isExample, setIsExample] = useState(false);
  const [logo, setLogo] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  useEffect(() => () => { if (logo) URL.revokeObjectURL(logo); }, [logo]);
  const number = draft.number || kind.number;
  const set = (change: Partial<Draft>) => { setDraft((current) => ({ ...current, ...change })); setIsExample(false); };
  const setItem = (index: number, change: Partial<Item>) => set({ items: draft.items.map((item, at) => at === index ? { ...item, ...change } : item) });

  let sums: ReturnType<typeof totals> | undefined, error: L | undefined;
  try { sums = totals(draft, kind.layout); } catch (problem) { if (!(problem instanceof InputError)) throw problem; error = problem.text; }
  const money = (value: bigint | undefined) => value === undefined ? '–' : formatMoney(value, draft.currency, sums!.digits, locale);
  const plain = (value: string) => Number.isFinite(Number(value)) ? new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-US', { maximumFractionDigits: 6 }).format(Number(value)) : value;
  const day = (value: string) => value ? new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(value)) : '';
  const slip = kind.layout === 'slip', expense = kind.layout === 'expense', priced = !slip;
  const touched = Boolean(draft.from || draft.to || draft.items.some(({ description, price }) => description || price));

  const history = useToolHistory('invoice-generator', { restore(entry) {
    try { setDraft({ ...blank(''), ...JSON.parse(entry.input ?? '') as Partial<Draft> }); setIsExample(false); } catch { /* An entry cut short by the size limit cannot be restored. */ }
    if (kinds.some(({ id }) => id === entry.action)) replaceRoute({ page: entry.action!, query: '' });
  } });
  const entry = () => ({ action: kind.id, input: JSON.stringify(draft), output: `${say(kind.title)} ${number}\n${draft.to}\n${priced ? money(sums?.total) : ''}`.trim() });
  useIdleHistory(history, () => touched && !isExample && !error ? entry() : undefined, [draft, kind.id]);

  function loadExample() {
    setDraft({ ...blank(''), from: say(['Studio Torin\n12 River Street, Hue\nhello@example.com', 'Studio Torin\n12 đường Bờ Sông, Huế\nhello@example.com']), to: say(['Example Ltd\n45 Market Road\nLondon', 'Công ty Ví Dụ\n45 đường Chợ Lớn\nTP. Hồ Chí Minh']), currency: locale === 'vi' ? 'VND' : 'USD', tax: slip || expense ? '' : '10',
      items: [{ description: say(['Website design', 'Thiết kế trang web']), quantity: '1', price: locale === 'vi' ? '12000000' : '1200', date: today() }, { description: say(['Support hours', 'Giờ hỗ trợ']), quantity: '3.5', price: locale === 'vi' ? '600000' : '60', date: today() }], note: slip ? '' : say(['Thank you for your business.', 'Cảm ơn quý khách.']) });
    setIsExample(true);
  }
  function print() {
    if (!isExample) history.commit(entry());
    const title = document.title;
    document.title = `${say(kind.title)} ${number}`;
    window.addEventListener('afterprint', () => { document.title = title; }, { once: true });
    window.print();
  }
  const amount = (id: 'discount' | 'tax' | 'shipping' | 'paid', label: L, unit?: string) => <TextInput label={say(label)} value={draft[id]} inputMode="decimal" placeholder="0" maxLength={20} autoComplete="off"
    rightSection={unit && <span className="field-unit">{unit}</span>} onChange={(event) => set({ [id]: event.currentTarget.value })} />;

  return <Paper className="panel invoice">
    <div className="invoice-form">
      <div className="tool-options quick-mode"><Select label={t('quick.mode')} value={kind.id} data={kinds.map(({ id }) => ({ value: id, label: t(entryNameKey(id as EntryId)) }))} onChange={(id) => { if (id) replaceRoute({ page: id, query: '' }); }} /></div>
      <div className="tool-options">
        <TextInput label={t('invoice.number')} value={draft.number} placeholder={kind.number} maxLength={60} autoComplete="off" onChange={(event) => set({ number: event.currentTarget.value })} />
        <TextInput label={say(kind.date)} type="date" value={draft.date} onChange={(event) => set({ date: event.currentTarget.value })} />
        {kind.due && <TextInput label={say(kind.due)} type="date" value={draft.due} onChange={(event) => set({ due: event.currentTarget.value })} />}
        {priced && <Select label={t('invoice.currency')} value={draft.currency} searchable data={Object.keys(currencies)} onChange={(currency) => { if (currency) set({ currency }); }} />}
      </div>
      <div className="invoice-parties">
        <Textarea label={say(kind.from)} rows={4} value={draft.from} placeholder={t('invoice.partyHint')} maxLength={2000} onChange={(event) => set({ from: event.currentTarget.value })} />
        <Textarea label={say(kind.to)} rows={4} value={draft.to} placeholder={t('invoice.partyHint')} maxLength={2000} onChange={(event) => set({ to: event.currentTarget.value })} />
      </div>
      <fieldset className="invoice-items"><legend>{t('invoice.items')}</legend>
        {draft.items.map((item, index) => <div className={'invoice-item is-' + kind.layout} key={index}>
          {expense && <TextInput label={t('invoice.date')} type="date" value={item.date} onChange={(event) => setItem(index, { date: event.currentTarget.value })} />}
          <TextInput label={t('invoice.description')} value={item.description} maxLength={500} autoComplete="off" onChange={(event) => setItem(index, { description: event.currentTarget.value })} />
          {!expense && <TextInput label={t('invoice.quantity')} value={item.quantity} inputMode="decimal" maxLength={20} autoComplete="off" onChange={(event) => setItem(index, { quantity: event.currentTarget.value })} />}
          {priced && <TextInput label={t(expense ? 'invoice.amount' : 'invoice.price')} value={item.price} inputMode="decimal" maxLength={20} autoComplete="off" onChange={(event) => setItem(index, { price: event.currentTarget.value })} />}
          <Button type="button" variant="subtle" className="chrome-icon" aria-label={t('invoice.remove', { count: index + 1 })} disabled={draft.items.length === 1} onClick={() => set({ items: draft.items.filter((_, at) => at !== index) })}><Trash2 size={18} aria-hidden="true" /></Button>
        </div>)}
        <Button type="button" variant="default" leftSection={<Plus size={16} aria-hidden="true" />} disabled={draft.items.length >= 200} onClick={() => set({ items: [...draft.items, { ...emptyItem, date: expense ? today() : '' }] })}>{t('invoice.add')}</Button>
      </fieldset>
      {kind.layout === 'priced' && <div className="tool-options">
        {amount('discount', ['Discount', 'Giảm giá'], '%')}{amount('tax', ['Tax', 'Thuế'], '%')}{amount('shipping', ['Shipping', 'Phí vận chuyển'])}{amount('paid', ['Already paid', 'Đã thanh toán'])}
      </div>}
      <Textarea label={t('invoice.note')} rows={2} value={draft.note} maxLength={3000} onChange={(event) => set({ note: event.currentTarget.value })} />
      {error && <ToolError live message={say(error)} />}
      <div className="actions invoice-actions">
        <Button type="button" leftSection={<Printer size={16} aria-hidden="true" />} disabled={Boolean(error)} onClick={print}>{t('invoice.print')}</Button>
        <input ref={picker} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden onChange={(event) => { const file = event.currentTarget.files?.[0]; if (file) setLogo(URL.createObjectURL(file)); event.currentTarget.value = ''; }} />
        <Button type="button" variant="default" leftSection={<ImagePlus size={16} aria-hidden="true" />} onClick={() => { if (logo) setLogo(''); else picker.current!.click(); }}>{t(logo ? 'invoice.logoRemove' : 'invoice.logo')}</Button>
        <ExampleButton onClick={loadExample} />
        <Button type="button" variant="subtle" disabled={!touched && !logo} onClick={() => { setDraft(blank('')); setLogo(''); setIsExample(false); }}>{t('common.clear')}</Button>
      </div>
      <p className="hint">{t('invoice.hint')}</p>
    </div>
    <article className="invoice-paper" aria-label={t('quick.preview')}>
      <header>
        <div>{logo && <img src={logo} alt={t('invoice.logoAlt')} />}<h2>{say(kind.title)}</h2></div>
        <dl><div><dt>{t('invoice.number')}</dt><dd>{number}</dd></div>{draft.date && <div><dt>{say(kind.date)}</dt><dd>{day(draft.date)}</dd></div>}{kind.due && draft.due && <div><dt>{say(kind.due)}</dt><dd>{day(draft.due)}</dd></div>}</dl>
      </header>
      <section className="invoice-parties"><div><h3>{say(kind.from)}</h3><p>{draft.from || '–'}</p></div><div><h3>{say(kind.to)}</h3><p>{draft.to || '–'}</p></div></section>
      <table>
        <thead><tr>{expense && <th>{t('invoice.date')}</th>}<th>{t('invoice.description')}</th>{!expense && <th className="is-number">{t('invoice.quantity')}</th>}{kind.layout === 'priced' && <th className="is-number">{t('invoice.price')}</th>}{priced && <th className="is-number">{t('invoice.amount')}</th>}</tr></thead>
        <tbody>{draft.items.map((item, index) => <tr key={index}>{expense && <td>{item.date}</td>}<td>{item.description || '–'}</td>{!expense && <td className="is-number">{plain(item.quantity)}</td>}{kind.layout === 'priced' && <td className="is-number">{plain(item.price)}</td>}{priced && <td className="is-number">{money(sums?.lines[index])}</td>}</tr>)}</tbody>
      </table>
      {priced && sums && <dl className="invoice-totals">
        {kind.layout === 'priced' && (sums.discount || sums.tax || sums.shipping) ? <div><dt>{t('invoice.subtotal')}</dt><dd>{money(sums.subtotal)}</dd></div> : null}
        {kind.layout === 'priced' && <>
          {sums.discount > 0n && <div><dt>{say(['Discount', 'Giảm giá'])} ({draft.discount}%)</dt><dd>−{money(sums.discount)}</dd></div>}
          {sums.tax > 0n && <div><dt>{say(['Tax', 'Thuế'])} ({draft.tax}%)</dt><dd>{money(sums.tax)}</dd></div>}
          {sums.shipping > 0n && <div><dt>{say(['Shipping', 'Phí vận chuyển'])}</dt><dd>{money(sums.shipping)}</dd></div>}
        </>}
        <div className="is-total"><dt>{t('invoice.total')}</dt><dd>{money(kind.layout === 'priced' ? sums.total : sums.subtotal)}</dd></div>
        {kind.layout === 'priced' && sums.paid > 0n && <><div><dt>{say(['Already paid', 'Đã thanh toán'])}</dt><dd>−{money(sums.paid)}</dd></div><div className="is-total"><dt>{t('invoice.balance')}</dt><dd>{money(sums.due)}</dd></div></>}
      </dl>}
      {(draft.note || kind.note) && <footer>{kind.note && <p>{say(kind.note)}</p>}{draft.note && <p>{draft.note}</p>}</footer>}
    </article>
  </Paper>;
}

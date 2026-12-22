import { Paper, Select, Textarea } from '@mantine/core';
import { useContext, useDeferredValue, useEffect, useRef } from 'react';
import { useIdleHistory, useToolHistory } from '../../app/history/react.ts';
import { replaceRoute } from '../../app/router.ts';
import { ToolPresetContext } from '../../app/url-options.ts';
import { useT } from '../../i18n/context.tsx';
import { ExampleButton } from '../../shared/example-button.tsx';
import { entryNameKey } from '../../shared/quick-tool/define.ts';
import { FileButton } from '../../shared/quick-tool/previews.tsx';
import { ToolActions } from '../../shared/tool-actions.tsx';
import { useClipboard } from '../../shared/use-clipboard.ts';
import { useToolInput } from '../../shared/use-tool-input.ts';

const modes = ['html-playground', 'css-playground'] as const;
const sampleHtml = '<article class="card">\n  <h1>Hello</h1>\n  <p>Edit the HTML or the CSS.</p>\n  <button>Say hi</button>\n</article>';
const sampleCss = '.card {\n  max-width: 320px;\n  padding: 24px;\n  border-radius: 16px;\n  background: #e6efe7;\n  font-family: sans-serif;\n}\nbutton {\n  padding: 8px 16px;\n  border: 0;\n  border-radius: 8px;\n  background: #103d35;\n  color: white;\n}\nbutton:hover { background: #1c6657; }';
const page = (html: string, css: string) => `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width">\n<title>Preview</title>\n<style>\n${css}\n</style>\n</head>\n<body>\n${html}\n</body>\n</html>\n`;

/**
 * The frame is sandboxed without scripts. The app's Content-Security-Policy also blocks inline styles in
 * it, so `<style>` elements and `style` attributes are applied through the CSSOM after parsing.
 */
function show(frame: HTMLIFrameElement, html: string, css: string) {
  const target = frame.contentDocument, view = frame.contentWindow as (Window & { CSSStyleSheet: typeof CSSStyleSheet }) | null;
  if (!target?.body || !view) return;
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  const own = [...parsed.querySelectorAll('style')].map((style) => { style.remove(); return style.textContent; });
  const inline = [...parsed.body.querySelectorAll('[style]')].map((element, index) => { const style = element.getAttribute('style')!; element.removeAttribute('style'); element.setAttribute('data-torin-style', String(index)); return style; });
  for (const element of parsed.querySelectorAll('script, link, meta, base, iframe, object, embed')) element.remove();
  target.body.replaceChildren(...[...parsed.body.childNodes].map((node) => target.importNode(node, true)));
  for (const element of target.querySelectorAll<HTMLElement>('[data-torin-style]')) { element.style.cssText = inline[Number(element.dataset.torinStyle)]; delete element.dataset.torinStyle; }
  const sheet = new view.CSSStyleSheet();
  sheet.replaceSync([...own, css].join('\n'));
  target.adoptedStyleSheets = [sheet];
}

export default function Playground() {
  const t = useT();
  const preset = useContext(ToolPresetContext).mode;
  const mode = modes.find((id) => id === preset) ?? modes[0];
  const html = useToolInput(sampleHtml), css = useToolInput(sampleCss);
  const clipboard = useClipboard();
  const frame = useRef<HTMLIFrameElement>(null);
  const shownHtml = useDeferredValue(html.value), shownCss = useDeferredValue(css.value);
  useEffect(() => { show(frame.current!, shownHtml, shownCss); }, [shownHtml, shownCss]);
  const document = html.value || css.value ? page(html.value, css.value) : '';
  const isExample = html.isExample && css.isExample;
  const history = useToolHistory('html-playground', { restore(entry) { html.set(entry.input ?? ''); css.set(entry.extra?.css ?? ''); } });
  const draft = () => ({ action: mode, input: html.value, output: document, extra: { css: css.value } });
  useIdleHistory(history, () => document && !isExample ? draft() : undefined, [document]);
  const editor = (input: typeof html, label: string, placeholder: string) => <Textarea key={label} label={label} placeholder={placeholder} value={input.value} {...input.fieldProps(clipboard.reset)} maxLength={500_000} rows={12} spellCheck={false}
    autoCapitalize="off" autoCorrect="off" classNames={{ input: 'mono-input' }} onChange={(event) => { input.set(event.target.value); clipboard.reset(); }} />;
  const editors = [editor(html, 'HTML', '<h1>…</h1>'), editor(css, 'CSS', 'h1 { … }')];
  return <Paper className="panel">
    <div className="tool-options quick-mode"><Select label={t('quick.mode')} value={mode} data={modes.map((id) => ({ value: id, label: t(entryNameKey(id)) }))}
      onChange={(id) => { if (id) replaceRoute({ page: id, query: '' }); }} /></div>
    <div className="editors">{mode === 'css-playground' ? [...editors].reverse() : editors}</div>
    <iframe ref={frame} className="playground-frame" title={t('quick.preview')} sandbox="allow-same-origin" onLoad={() => show(frame.current!, html.value, css.value)} />
    <p className="hint">{t('playground.note')}</p>
    <ToolActions clipboard={clipboard} copyValue={document} onCopy={() => { if (!isExample) history.commit(draft()); }} onClear={() => { html.clear(); css.clear(); clipboard.reset(); }} clearDisabled={!document}>
      {document && <FileButton text={document} name="page.html" type="text/html" />}
      <ExampleButton onClick={() => { html.loadExample(); css.loadExample(); clipboard.reset(); }} />
    </ToolActions>
  </Paper>;
}

import { Button } from '@mantine/core';
import { Download } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useT } from '../../i18n/context.tsx';
import { download } from '../download.ts';

export function FileButton({ text, name, type }: { text: string; name: string; type: string }) {
  const t = useT();
  return <Button type="button" variant="default" leftSection={<Download size={16} aria-hidden="true" />}
    onClick={() => download(text, name, type)}>{t('quick.download')}</Button>;
}

/** Rasterizes an SVG at `scale` times its own size. */
async function svgToPng(markup: string, scale = 4) {
  const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    const factor = Math.min(scale, 4096 / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * factor));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * factor));
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The picture is an <img> of the SVG, so nothing inside the markup can run or load anything. */
export function SvgPreview({ markup, name, alt, pngScale }: { markup: string; name: string; alt: string; pngScale?: number }) {
  const t = useT();
  return <div className="svg-preview">
    <div className="svg-preview-picture"><img src={'data:image/svg+xml,' + encodeURIComponent(markup)} alt={alt} /></div>
    <div className="actions">
      <Button type="button" variant="default" leftSection={<Download size={16} aria-hidden="true" />} onClick={() => download(markup, name + '.svg', 'image/svg+xml')}>{t('quick.svg')}</Button>
      <Button type="button" variant="default" leftSection={<Download size={16} aria-hidden="true" />}
        onClick={() => { void svgToPng(markup, pngScale).then((blob) => { if (blob) download(blob, name + '.png'); }); }}>{t('quick.png')}</Button>
    </div>
  </div>;
}

/** Styles are set through the CSSOM: the Content-Security-Policy blocks inline style attributes in markup. */
export function CssPreview({ css, text, backdrop }: { css: string; text?: string; backdrop?: string }) {
  const t = useT();
  const sample = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    sample.current!.style.cssText = css;
    stage.current!.style.cssText = backdrop ? 'background: ' + backdrop : '';
  }, [css, backdrop]);
  return <div className="css-preview" ref={stage} role="img" aria-label={t('quick.preview')}><div className="css-preview-sample" ref={sample}>{text}</div></div>;
}

export function HtmlPreview({ html }: { html: string }) {
  const t = useT();
  return <section className="html-preview" aria-label={t('quick.preview')} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Player and download for a sound the tool made. */
export function SoundPreview({ blob, name }: { blob: Blob; name: string }) {
  const t = useT();
  const [url, setUrl] = useState('');
  useEffect(() => {
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return <div className="sound-preview">{url && <audio controls src={url} aria-label={name} />}
    <Button type="button" variant="default" leftSection={<Download size={16} aria-hidden="true" />} onClick={() => download(blob, name)}>{t('quick.download')}</Button></div>;
}

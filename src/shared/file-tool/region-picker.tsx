import { Button, TextInput } from '@mantine/core';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { useT } from '../../i18n/context.tsx';
import type { Region } from './types.ts';

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));

/** Draw areas on a picture with a mouse or finger, or type them in pixels. */
export function RegionPicker({ file, many, ratio, regions, onChange }: {
  file: File; many: boolean;
  /** Width over height, in picture pixels, that a drawn area keeps. */
  ratio?: number;
  regions: readonly Region[];
  onChange: (regions: readonly Region[]) => void;
}) {
  const t = useT();
  const [source, setSource] = useState('');
  const [size, setSize] = useState({ width: 0, height: 0 });
  const start = useRef<{ x: number; y: number; move?: Region }>(undefined);
  const [draft, setDraft] = useState<Region>();
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSource(url);
    setSize({ width: 0, height: 0 });
    return () => URL.revokeObjectURL(url);
  }, [file]);

  /** Shrinks an area to the ratio, keeping the corner where the drag began. */
  function fit(region: Region, right = true, down = true): Region {
    if (!ratio || !size.width) return region;
    const unit = ratio * size.height / size.width;
    const width = Math.min(region.width, region.height * unit), height = width / unit;
    return { x: right ? region.x : region.x + region.width - width, y: down ? region.y : region.y + region.height - height, width, height };
  }
  useEffect(() => {
    if (!ratio || !size.width || many) return;
    const unit = ratio * size.height / size.width, width = Math.min(1, unit) , height = width / unit;
    onChange([{ x: (1 - width) / 2, y: (1 - height) / 2, width, height }]);
  }, [ratio, size.width, size.height]);

  function place(event: PointerEvent) {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: clamp((event.clientX - box.left) / box.width), y: clamp((event.clientY - box.top) / box.height) };
  }
  function down(event: PointerEvent) {
    if (event.button) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const at = place(event), last = regions[0];
    // Dragging inside the crop area moves it; elsewhere a new area starts.
    const inside = !many && last && (last.width < .999 || last.height < .999) && at.x > last.x && at.x < last.x + last.width && at.y > last.y && at.y < last.y + last.height;
    start.current = { ...at, move: inside ? last : undefined };
  }
  function move(event: PointerEvent) {
    if (!start.current) return;
    const at = place(event), from = start.current;
    if (from.move) { setDraft({ ...from.move, x: clamp(from.move.x + at.x - from.x, 0, 1 - from.move.width), y: clamp(from.move.y + at.y - from.y, 0, 1 - from.move.height) }); return; }
    setDraft(fit({ x: Math.min(at.x, from.x), y: Math.min(at.y, from.y), width: Math.abs(at.x - from.x), height: Math.abs(at.y - from.y) }, at.x >= from.x, at.y >= from.y));
  }
  function up() {
    if (draft && draft.width > .004 && draft.height > .004) onChange(many ? [...regions, draft] : [draft]);
    start.current = undefined;
    setDraft(undefined);
  }
  const shown = draft ? many ? [...regions, draft] : [draft] : regions;
  const edited = many ? regions.length - 1 : 0, current = regions[edited];
  function type(key: Exclude<keyof Region, 'page'>, text: string) {
    const across = key === 'x' || key === 'width', value = clamp(Number(text) / (across ? size.width : size.height) || 0);
    const next = { ...(current ?? { x: 0, y: 0, width: 1, height: 1 }), [key]: value };
    if (ratio && key === 'width') next.height = value * size.width / ratio / size.height;
    if (ratio && key === 'height') next.width = value * size.height * ratio / size.width;
    next.x = clamp(next.x, 0, 1); next.y = clamp(next.y, 0, 1);
    next.width = Math.min(next.width, 1 - next.x); next.height = Math.min(next.height, 1 - next.y);
    onChange(current ? regions.map((region, index) => index === edited ? next : region) : [next]);
  }
  const pixels = (key: Exclude<keyof Region, 'page'>) => current ? String(Math.round(current[key] * (key === 'x' || key === 'width' ? size.width : size.height))) : '';

  return <div className="region-picker">
    <p className="hint">{t(many ? 'files.drawMany' : 'files.drawOne')}</p>
    <div className="region-stage" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { start.current = undefined; setDraft(undefined); }}>
      {source && <img src={source} alt={file.name} draggable={false} onLoad={(event) => setSize({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })} />}
      {shown.map(({ x, y, width, height }, index) => <div key={index} className={many ? 'region is-cover' : 'region'} style={{ left: x * 100 + '%', top: y * 100 + '%', width: width * 100 + '%', height: height * 100 + '%' }} />)}
    </div>
    {size.width > 0 && <div className="region-numbers">
      {(['x', 'y', 'width', 'height'] as const).map((key) => <TextInput key={key + (draft ? '' : edited)} type="number" min={0} label={t(`files.${key}`)} value={pixels(key)} rightSection={<span className="field-unit">px</span>} onChange={(event) => type(key, event.currentTarget.value)} />)}
      <Button type="button" variant="default" disabled={!regions.length} onClick={() => onChange(many ? regions.slice(0, -1) : [])}>{t(many ? 'files.undoArea' : 'files.wholePicture')}</Button>
      {many && <Button type="button" variant="default" disabled={!size.width} onClick={() => onChange([...regions, { x: .35, y: .4, width: .3, height: .2 }])}>{t('files.addArea')}</Button>}
    </div>}
  </div>;
}

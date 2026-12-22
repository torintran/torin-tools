import { Button } from '@mantine/core';
import { useEffect, useRef, type PointerEvent } from 'react';
import { useT } from '../../i18n/context.tsx';

/** A box to sign in with a mouse, pen or finger. Its value is a PNG data address, or blank. */
export function SignaturePad({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const t = useT();
  const canvas = useRef<HTMLCanvasElement>(null), last = useRef<{ x: number; y: number }>(undefined);
  useEffect(() => { if (!value) canvas.current!.getContext('2d')!.clearRect(0, 0, 1200, 360); }, [value]);
  const place = (event: PointerEvent) => { const box = canvas.current!.getBoundingClientRect(); return { x: (event.clientX - box.left) * 1200 / box.width, y: (event.clientY - box.top) * 360 / box.height }; };
  function line(event: PointerEvent) {
    if (!last.current) return;
    const pen = canvas.current!.getContext('2d')!, next = place(event);
    pen.strokeStyle = '#12233f'; pen.lineWidth = 7; pen.lineCap = pen.lineJoin = 'round';
    pen.beginPath(); pen.moveTo(last.current.x, last.current.y); pen.lineTo(next.x, next.y); pen.stroke();
    last.current = next;
  }
  function stop() { if (last.current) { last.current = undefined; onChange(canvas.current!.toDataURL('image/png')); } }
  return <div className="signature-field"><div className="signature-label">{label}</div>
    <canvas ref={canvas} className="signature-pad" width={1200} height={360} role="img" aria-label={label}
      onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); last.current = place(event); line(event); }} onPointerMove={line} onPointerUp={stop} onPointerCancel={stop} />
    {value && <Button type="button" variant="subtle" size="sm" onClick={() => onChange('')}>{t('files.clearSignature')}</Button>}
  </div>;
}

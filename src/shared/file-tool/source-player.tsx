import { Button } from '@mantine/core';
import { useEffect, useRef, useState } from 'react';
import { useT } from '../../i18n/context.tsx';
import { formatTime, parseTime } from '../media/time.ts';

const seconds = (text: string | undefined) => { try { return parseTime(text); } catch { return undefined; } };
/** The chosen sound or video, with buttons to mark where the wanted part starts and ends. */
export function SourcePlayer({ file, start, end, onPart }: { file: File; start?: string; end?: string; onPart?: (field: 'start' | 'end', value: string) => void }) {
  const t = useT();
  const [url, setUrl] = useState('');
  const player = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  const stop = useRef<number>(undefined);
  useEffect(() => {
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  const video = file.type.startsWith('video/') || /\.(mp4|m4v|mov|webm|mkv)$/i.test(file.name);
  const props = { ref: player, src: url || undefined, controls: true, 'aria-label': file.name, onTimeUpdate() { if (stop.current !== undefined && player.current!.currentTime >= stop.current) { player.current!.pause(); stop.current = undefined; } } };
  return <div className="source-player">
    {video ? <video {...props} playsInline /> : <audio {...props} />}
    {onPart && <div className="actions">
      <Button type="button" variant="default" onClick={() => onPart('start', formatTime(player.current!.currentTime))}>{t('media.startHere')}</Button>
      <Button type="button" variant="default" onClick={() => onPart('end', formatTime(player.current!.currentTime))}>{t('media.endHere')}</Button>
      <Button type="button" variant="subtle" onClick={() => { player.current!.currentTime = seconds(start) ?? 0; stop.current = seconds(end); void player.current!.play(); }}>{t('media.playPart')}</Button>
    </div>}
  </div>;
}

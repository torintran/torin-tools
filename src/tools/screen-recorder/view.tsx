import { Button, Checkbox, Paper, Select } from '@mantine/core';
import { Camera, Circle, Download, Pause, Play, Square } from 'lucide-react';
import { useContext, useEffect, useRef, useState } from 'react';
import { formatBytes } from '../../app/history/format.ts';
import { replaceRoute } from '../../app/router.ts';
import { ToolPresetContext } from '../../app/url-options.ts';
import { useLocale, useT } from '../../i18n/context.tsx';
import type { MessageKey } from '../../i18n/messages/en.ts';
import { download } from '../../shared/download.ts';
import type { OutputFile } from '../../shared/file-tool/types.ts';
import { formatTime } from '../../shared/media/time.ts';
import { entryNameKey } from '../../shared/quick-tool/define.ts';
import { createContext, InputError, pick } from '../../shared/quick-tool/types.ts';
import { ToolError } from '../../shared/tool-feedback.tsx';

const modes = ['screen-recorder', 'webcam-recorder', 'voice-recorder', 'webcam-photo'] as const;
type Mode = typeof modes[number];
const failure = (error: unknown): MessageKey => ({ NotAllowedError: 'recorder.denied', NotFoundError: 'recorder.noDevice', NotReadableError: 'recorder.busy' } as const)[(error as Error).name as 'NotAllowedError'] ?? 'recorder.unsupported';
const stop = (streams: readonly MediaStream[]) => { for (const stream of streams) for (const track of stream.getTracks()) track.stop(); };
/** Name with the date and time, such as `screen-2026-12-22-14-05-30`. */
const stamp = (kind: string) => { const now = new Date(), two = (value: number) => String(value).padStart(2, '0'); return `${kind}-${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}-${two(now.getHours())}-${two(now.getMinutes())}-${two(now.getSeconds())}`; };

function LiveVideo({ stream, mirror }: { stream: MediaStream; mirror?: boolean }) {
  const t = useT();
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => { video.current!.srcObject = stream; }, [stream]);
  return <video ref={video} className={mirror ? 'recorder-live is-mirrored' : 'recorder-live'} autoPlay muted playsInline aria-label={t('recorder.preview')} />;
}
function Recorder({ mode }: { mode: Exclude<Mode, 'webcam-photo'> }) {
  const t = useT();
  const { locale } = useLocale();
  const [state, setState] = useState<'idle' | 'asking' | 'recording' | 'paused'>('idle');
  const [stream, setStream] = useState<MediaStream>();
  const [voice, setVoice] = useState(mode !== 'screen-recorder');
  const [time, setTime] = useState(0);
  const [made, setMade] = useState<{ file: File; url: string; seconds: number }>();
  const [format, setFormat] = useState(mode === 'voice-recorder' ? 'mp3' : 'mp4');
  const [saving, setSaving] = useState<number>();
  const [error, setError] = useState('');
  const work = useRef<{ recorder?: MediaRecorder; streams: MediaStream[]; audio?: AudioContext; gone?: boolean; before: number; since?: number }>({ streams: [], before: 0 });
  const elapsed = () => work.current.before + (work.current.since === undefined ? 0 : (performance.now() - work.current.since) / 1000);
  useEffect(() => { if (state !== 'recording') return; const timer = setInterval(() => setTime(elapsed()), 250); return () => clearInterval(timer); }, [state]);
  useEffect(() => { const current = work.current; current.gone = false; return () => { current.gone = true; if (current.recorder?.state !== 'inactive') current.recorder?.stop(); stop(current.streams); void current.audio?.close(); }; }, []);
  useEffect(() => () => { if (made) URL.revokeObjectURL(made.url); }, [made]);

  async function start() {
    const current = work.current;
    setError(''); setState('asking');
    try {
      const wanted: MediaStream[] = current.streams = [];
      if (mode === 'screen-recorder') wanted.push(await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true }));
      else if (mode === 'webcam-recorder') wanted.push(await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: voice }));
      if (mode === 'voice-recorder' || (mode === 'screen-recorder' && voice)) wanted.push(await navigator.mediaDevices.getUserMedia({ audio: true }));
      if (current.gone) { stop(wanted); return; }
      const sounds = wanted.filter((item) => item.getAudioTracks().length);
      let tracks = wanted.flatMap((item) => item.getTracks());
      if (sounds.length > 1) {
        // A recording holds one sound track, so the computer's sound and the voice are mixed.
        const audio = current.audio = new AudioContext(), mix = audio.createMediaStreamDestination();
        for (const item of sounds) audio.createMediaStreamSource(item).connect(mix);
        tracks = [...wanted.flatMap((item) => item.getVideoTracks()), ...mix.stream.getTracks()];
      }
      const whole = new MediaStream(tracks), mimeType = (mode === 'voice-recorder' ? ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg'] : ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm', 'video/mp4']).find((type) => MediaRecorder.isTypeSupported(type)), recorder = current.recorder = new MediaRecorder(whole, { mimeType, ...(mode === 'voice-recorder' ? {} : { videoBitsPerSecond: 6_000_000 }) }), parts: Blob[] = [];
      recorder.ondataavailable = ({ data }) => { if (data.size) parts.push(data); };
      recorder.onstop = () => {
        const seconds = elapsed();
        stop(current.streams); void current.audio?.close(); current.audio = undefined; current.since = undefined;
        if (current.gone) return;
        const type = recorder.mimeType.split(';')[0], file = new File(parts, stamp(mode.split('-')[0]) + (type.endsWith('mp4') ? '.mp4' : type.endsWith('ogg') ? '.ogg' : '.webm'), { type });
        setStream(undefined); setState('idle'); setTime(seconds); setMade({ file, url: URL.createObjectURL(file), seconds });
      };
      // The browser's own "Stop sharing" button ends the picture.
      whole.getVideoTracks()[0]?.addEventListener('ended', () => { if (recorder.state !== 'inactive') recorder.stop(); });
      recorder.start(1000);
      current.before = 0; current.since = performance.now();
      setMade(undefined); setTime(0); setStream(whole.getVideoTracks().length ? whole : undefined); setState('recording');
    } catch (problem) { stop(current.streams); if (!current.gone) { setState('idle'); setError(t(failure(problem))); } }
  }
  function pause() {
    const { current } = work, recorder = current.recorder!;
    if (recorder.state === 'recording') { recorder.pause(); current.before = elapsed(); current.since = undefined; setState('paused'); } else { recorder.resume(); current.since = performance.now(); setState('recording'); }
  }
  async function save() {
    if (!made) return;
    setSaving(0); setError('');
    const context = { ...createContext(locale), regions: [], check() { if (work.current.gone) throw new Error('left'); }, progress: setSaving };
    try {
      let result: OutputFile;
      if (mode === 'voice-recorder') { const { savedSound } = await import('../../shared/media/audio-mode.ts'), { readSound } = await import('../../shared/media/media.ts'); result = await savedSound(await readSound(made.file, context), made.file.name.replace(/\.\w+$/, ''), { format, kbps: '128' }, context); }
      // Rewriting the file also adds its length, which browsers leave out while recording.
      else { const { convertVideo } = await import('../../shared/media/video.ts'); result = await convertVideo(made.file, format as 'mp4', '', context); }
      download(result.blob, result.name);
    } catch (problem) { if (!work.current.gone) { setError(problem instanceof InputError ? pick(problem.text, locale) : t('recorder.saveError')); } }
    if (!work.current.gone) setSaving(undefined);
  }
  const busy = state === 'recording' || state === 'paused';
  return <>
    {stream && mode === 'webcam-recorder' && <LiveVideo stream={stream} mirror />}
    {stream && mode === 'screen-recorder' && <LiveVideo stream={stream} />}
    {!busy && mode !== 'voice-recorder' && <div className="checkbox-group"><Checkbox label={t('recorder.withVoice')} checked={voice} onChange={(event) => setVoice(event.currentTarget.checked)} /></div>}
    {busy && <p className="recorder-time" data-live={state === 'recording' || undefined}><Circle size={14} fill="currentColor" aria-hidden="true" /><span role="timer">{formatTime(Math.floor(time))}</span></p>}
    <div className="actions">
      {!busy ? <Button type="button" leftSection={<Circle size={16} fill="currentColor" aria-hidden="true" />} disabled={state === 'asking'} onClick={() => { void start(); }}>{t(made ? 'recorder.again' : 'recorder.start')}</Button>
        : <><Button type="button" leftSection={<Square size={16} fill="currentColor" aria-hidden="true" />} onClick={() => work.current.recorder!.stop()}>{t('recorder.stop')}</Button>
          <Button type="button" variant="default" leftSection={state === 'paused' ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />} onClick={pause}>{t(state === 'paused' ? 'recorder.resume' : 'recorder.pause')}</Button></>}
    </div>
    {error && <ToolError live message={error} />}
    {made && <section className="recorder-result" aria-label={t('quick.results')}>
      {mode === 'voice-recorder' ? <audio controls src={made.url} aria-label={made.file.name} /> : <video controls playsInline src={made.url} aria-label={made.file.name} />}
      <p className="hint">{formatTime(made.seconds)} · {formatBytes(made.file.size, locale)}</p>
      <div className="tool-options quick-options"><Select label={t('recorder.format')} value={format} data={mode === 'voice-recorder' ? [{ value: 'mp3', label: 'MP3' }, { value: 'wav', label: 'WAV' }, { value: 'm4a', label: 'M4A' }, { value: 'ogg', label: 'OGG' }] : [{ value: 'mp4', label: 'MP4' }, { value: 'webm', label: 'WebM' }]} onChange={(value) => { if (value) setFormat(value); }} /></div>
      <div className="actions"><Button type="button" leftSection={<Download size={16} aria-hidden="true" />} disabled={saving !== undefined} onClick={() => { void save(); }}>{saving === undefined ? t('quick.download') : `${t('files.working')} ${Math.round(saving * 100)}%`}</Button></div>
    </section>}
    <p className="hint">{t(mode === 'screen-recorder' ? 'recorder.screenHint' : 'recorder.hint')}</p>
  </>;
}
function Photo() {
  const t = useT();
  const [stream, setStream] = useState<MediaStream>();
  const [mirror, setMirror] = useState(true);
  const [wait, setWait] = useState('0');
  const [left, setLeft] = useState(0);
  const [photos, setPhotos] = useState<{ blob: Blob; url: string; name: string }[]>([]);
  const [error, setError] = useState('');
  const kept = useRef<{ stream?: MediaStream; urls: string[]; gone?: boolean; timer?: ReturnType<typeof setTimeout> }>({ urls: [] });
  const area = useRef<HTMLDivElement>(null);
  useEffect(() => { const current = kept.current; current.gone = false; return () => { current.gone = true; clearTimeout(current.timer); if (current.stream) stop([current.stream]); current.urls.forEach((url) => URL.revokeObjectURL(url)); }; }, []);
  async function open() {
    setError('');
    try { const next = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1920 }, height: { ideal: 1080 } } }); if (kept.current.gone) { stop([next]); return; } kept.current.stream = next; setStream(next); } catch (problem) { if (!kept.current.gone) setError(t(failure(problem))); }
  }
  function take(seconds: number) {
    if (seconds > 0) { setLeft(seconds); kept.current.timer = setTimeout(() => take(seconds - 1), 1000); return; }
    setLeft(0);
    const video = area.current?.querySelector('video');
    if (!video?.videoWidth) return;
    const canvas = document.createElement('canvas'), pen = canvas.getContext('2d')!;
    canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    if (mirror) { pen.translate(canvas.width, 0); pen.scale(-1, 1); }
    pen.drawImage(video, 0, 0);
    canvas.toBlob((blob) => { if (!blob || kept.current.gone) return; const url = URL.createObjectURL(blob); kept.current.urls.push(url); setPhotos((list) => [{ blob, url, name: stamp('photo') + '.jpg' }, ...list]); }, 'image/jpeg', .94);
  }
  return <>
    {stream && <div ref={area} className="recorder-stage"><LiveVideo stream={stream} mirror={mirror} />{left > 0 && <span className="recorder-count" role="status">{left}</span>}</div>}
    {error && <ToolError live message={error} />}
    {stream && <div className="tool-options quick-options"><Select label={t('recorder.timer')} value={wait} data={[{ value: '0', label: t('recorder.now') }, { value: '3', label: '3 s' }, { value: '10', label: '10 s' }]} onChange={(value) => { if (value) setWait(value); }} /></div>}
    {stream && <div className="checkbox-group"><Checkbox label={t('recorder.mirror')} checked={mirror} onChange={(event) => setMirror(event.currentTarget.checked)} /></div>}
    <div className="actions">{stream
      ? <><Button type="button" leftSection={<Camera size={16} aria-hidden="true" />} disabled={left > 0} onClick={() => take(Number(wait))}>{t('recorder.take')}</Button><Button type="button" variant="subtle" onClick={() => { clearTimeout(kept.current.timer); setLeft(0); stop([stream]); setStream(undefined); }}>{t('recorder.close')}</Button></>
      : <Button type="button" leftSection={<Camera size={16} aria-hidden="true" />} onClick={() => { void open(); }}>{t('recorder.open')}</Button>}</div>
    {photos.length > 0 && <section className="file-results" aria-label={t('quick.results')}><ul data-single={photos.length === 1 || undefined}>{photos.map(({ url, name, blob }) => <li key={url} className="file-result"><div className="file-result-picture"><img src={url} alt={name} /></div>
      <Button type="button" variant="default" size="sm" leftSection={<Download size={16} aria-hidden="true" />} aria-label={t('files.downloadOne', { name })} onClick={() => download(blob, name)}>{t('quick.download')}</Button></li>)}</ul></section>}
    <p className="hint">{t('recorder.hint')}</p>
  </>;
}
export default function View() {
  const t = useT();
  const preset = useContext(ToolPresetContext).mode;
  const mode = modes.find((id) => id === preset) ?? modes[0];
  return <Paper className="panel">
    <div className="tool-options quick-mode"><Select label={t('quick.mode')} value={mode} data={modes.map((id) => ({ value: id, label: t(entryNameKey(id)) }))} onChange={(id) => { if (id) replaceRoute({ page: id, query: '' }); }} /></div>
    {mode === 'webcam-photo' ? <Photo /> : <Recorder key={mode} mode={mode} />}
  </Paper>;
}

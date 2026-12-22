import { Button, Paper, Select, Slider, TextInput } from '@mantine/core';
import '@mantine/core/styles/Slider.css';
import { Minus, Play, Plus, RotateCcw, Square } from 'lucide-react';
import { useContext, useEffect, useRef, useState } from 'react';
import { replaceRoute } from '../../app/router.ts';
import { ToolPresetContext } from '../../app/url-options.ts';
import { useLocale, useT } from '../../i18n/context.tsx';
import { entryNameKey } from '../../shared/quick-tool/define.ts';
import { clampBpm, tappedBpm, tempoName } from './tempo.ts';

const modes = ['metronome', 'bpm-counter'] as const;

function Metronome() {
  const t = useT();
  const [bpm, setBpm] = useState(120);
  const [typed, setTyped] = useState('120');
  const [beats, setBeats] = useState('4');
  const [split, setSplit] = useState('1');
  const [playing, setPlaying] = useState(false);
  const [beat, setBeat] = useState(-1);
  const audio = useRef<AudioContext>(undefined);
  const live = useRef({ bpm, beats: 4, split: 1 });
  live.current = { bpm, beats: Number(beats), split: Number(split) };
  const change = (value: number) => { const next = clampBpm(value); setBpm(next); setTyped(String(next)); };
  useEffect(() => {
    if (!playing) return;
    const context = audio.current!;
    let next = context.currentTime + .08, step = 0;
    const shown: { at: number; beat: number }[] = [];
    // Clicks are booked a little ahead on the sound card's clock: timers alone would wander.
    const timer = setInterval(() => {
      const { bpm, beats, split } = live.current;
      while (next < context.currentTime + .15) {
        const main = step % split === 0, count = Math.floor(step / split) % beats, tone = context.createOscillator(), volume = context.createGain();
        tone.frequency.value = main ? count ? 1000 : 1500 : 700;
        volume.gain.setValueAtTime(main ? .5 : .25, next);
        volume.gain.exponentialRampToValueAtTime(.001, next + .05);
        tone.connect(volume).connect(context.destination);
        tone.start(next); tone.stop(next + .06);
        if (main) shown.push({ at: next, beat: count });
        next += 60 / bpm / split;
        step = (step + 1) % (split * beats);
      }
      while (shown[0]?.at <= context.currentTime) setBeat(shown.shift()!.beat);
    }, 25);
    return () => { clearInterval(timer); setBeat(-1); };
  }, [playing]);
  useEffect(() => () => { void audio.current?.close(); }, []);
  async function toggle() {
    if (!playing) { audio.current ??= new AudioContext(); await audio.current.resume(); }
    setPlaying(!playing);
  }
  return <>
    <div className="metronome-beats" aria-hidden="true">{Array.from({ length: Number(beats) }, (_, index) => <span key={index} data-on={index === beat || undefined} />)}</div>
    <div className="metronome-tempo">
      <Button type="button" variant="default" aria-label={t('metronome.slower')} onClick={() => change(bpm - 1)}><Minus size={18} aria-hidden="true" /></Button>
      <TextInput label={t('metronome.bpm')} type="number" min={20} max={400} value={typed} onChange={(event) => { setTyped(event.currentTarget.value); const value = Number(event.currentTarget.value); if (value >= 20 && value <= 400) setBpm(value); }} onBlur={() => setTyped(String(bpm))} />
      <Button type="button" variant="default" aria-label={t('metronome.faster')} onClick={() => change(bpm + 1)}><Plus size={18} aria-hidden="true" /></Button>
    </div>
    <p className="metronome-name">{tempoName(bpm)}</p>
    <Slider min={20} max={300} value={Math.min(300, bpm)} onChange={change} label={null} thumbLabel={t('metronome.bpm')} />
    <div className="tool-options quick-options">
      <Select label={t('metronome.beats')} value={beats} data={Array.from({ length: 12 }, (_, index) => String(index + 1))} onChange={(value) => { if (value) setBeats(value); }} />
      <Select label={t('metronome.split')} value={split} data={[{ value: '1', label: t('metronome.quarter') }, { value: '2', label: t('metronome.eighth') }, { value: '3', label: t('metronome.triplet') }, { value: '4', label: t('metronome.sixteenth') }]} onChange={(value) => { if (value) setSplit(value); }} />
    </div>
    <div className="actions"><Button type="button" leftSection={playing ? <Square size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />} onClick={() => { void toggle(); }}>{t(playing ? 'metronome.stop' : 'metronome.start')}</Button></div>
  </>;
}
function Counter() {
  const t = useT();
  const { locale } = useLocale();
  const [taps, setTaps] = useState<number[]>([]);
  const bpm = tappedBpm(taps);
  return <>
    <button type="button" className="tap-pad" onPointerDown={(event) => { const time = event.timeStamp; setTaps((list) => [...list.length && time - list[list.length - 1] > 2500 ? [] : list, time].slice(-17)); }}
      onKeyDown={(event) => { if (event.repeat || (event.key !== ' ' && event.key !== 'Enter')) return; const time = event.timeStamp; setTaps((list) => [...list.length && time - list[list.length - 1] > 2500 ? [] : list, time].slice(-17)); }}>
      <strong>{bpm ? new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(bpm) : '–'}</strong><span>BPM</span><small>{t('metronome.tap')}</small></button>
    <p className="metronome-name" role="status">{bpm ? tempoName(bpm) : t('metronome.tapHint')}</p>
    <div className="actions"><Button type="button" variant="subtle" leftSection={<RotateCcw size={16} aria-hidden="true" />} disabled={!taps.length} onClick={() => setTaps([])}>{t('metronome.reset')}</Button></div>
  </>;
}
export default function View() {
  const t = useT();
  const preset = useContext(ToolPresetContext).mode;
  const mode = modes.find((id) => id === preset) ?? modes[0];
  return <Paper className="panel">
    <div className="tool-options quick-mode"><Select label={t('quick.mode')} value={mode} data={modes.map((id) => ({ value: id, label: t(entryNameKey(id)) }))} onChange={(id) => { if (id) replaceRoute({ page: id, query: '' }); }} /></div>
    {mode === 'metronome' ? <Metronome /> : <Counter />}
  </Paper>;
}

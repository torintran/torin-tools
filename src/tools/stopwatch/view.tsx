import { Button, Checkbox, Paper, Select, Table, TextInput } from '@mantine/core';
import { Flag, Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { useContext, useEffect, useRef, useState } from 'react';
import { replaceRoute } from '../../app/router.ts';
import { ToolPresetContext } from '../../app/url-options.ts';
import { useT } from '../../i18n/context.tsx';
import { entryNameKey } from '../../shared/quick-tool/define.ts';
import { formatClock, nextPhase, phaseKind } from './time.ts';

const modes = ['stopwatch', 'countdown-timer', 'pomodoro-timer'] as const;

/** Three short beeps. The context must be made from a click, or browsers keep it silent. */
function beep(audio: AudioContext | undefined) {
  if (!audio) return;
  for (let index = 0; index < 3; index++) {
    const tone = audio.createOscillator(), volume = audio.createGain(), start = audio.currentTime + index * .35;
    tone.frequency.value = 880;
    volume.gain.setValueAtTime(.25, start);
    volume.gain.exponentialRampToValueAtTime(.001, start + .3);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + .3);
  }
}

/** Elapsed time from the clock, not from counting ticks, so a throttled background tab stays right. */
function useElapsed(fast: boolean) {
  const [run, setRun] = useState<{ since?: number; before: number }>({ before: 0 });
  const [now, setNow] = useState(0);
  const running = run.since !== undefined;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), fast ? 37 : 200);
    return () => clearInterval(timer);
  }, [running, fast]);
  const elapsed = run.before + (run.since === undefined ? 0 : Math.max(0, now - run.since));
  return {
    elapsed, running,
    start() { const time = Date.now(); setNow(time); setRun((current) => ({ ...current, since: time })); },
    pause() { setRun((current) => ({ before: current.before + (current.since === undefined ? 0 : Date.now() - current.since) })); },
    reset(keepRunning = false) { const time = Date.now(); setNow(time); setRun({ before: 0, since: keepRunning ? time : undefined }); },
  };
}

function Clock({ mode }: { mode: typeof modes[number] }) {
  const t = useT();
  const clock = useElapsed(mode === 'stopwatch');
  const [laps, setLaps] = useState<number[]>([]);
  const [length, setLength] = useState({ hours: '0', minutes: '5', seconds: '0' });
  const [plan, setPlan] = useState({ work: '25', short: '5', long: '15' });
  const [phase, setPhase] = useState(0);
  const [sound, setSound] = useState(true);
  const [finished, setFinished] = useState('');
  const audio = useRef<AudioContext>(undefined);
  const title = useRef(document.title);
  const minutes = (value: string, most: number) => Math.min(most, Math.max(0, Math.floor(Number(value)) || 0));
  const kind = phaseKind(phase);
  const total = mode === 'pomodoro-timer' ? Math.max(1, minutes(plan[kind], 180)) * 60_000
    : (minutes(length.hours, 99) * 3600 + minutes(length.minutes, 59) * 60 + minutes(length.seconds, 59)) * 1000;
  const left = Math.max(0, total - clock.elapsed);
  const shown = mode === 'stopwatch' ? formatClock(clock.elapsed, true) : formatClock(left);
  const untouched = !clock.running && clock.elapsed === 0;

  useEffect(() => {
    if (mode === 'stopwatch' || !clock.running || left > 0) return;
    if (sound) beep(audio.current);
    if (mode === 'pomodoro-timer') {
      setFinished(t(`stopwatch.done.${kind}`));
      setPhase(nextPhase(phase));
      clock.reset(true);
    } else {
      setFinished(t('stopwatch.timeUp'));
      clock.reset();
    }
  });
  const status = mode === 'stopwatch' ? '' : shown;
  useEffect(() => {
    if (!clock.running || !status) return;
    document.title = status + ' · ' + title.current;
    return () => { document.title = title.current; };
  }, [clock.running, status]);
  useEffect(() => () => { void audio.current?.close(); }, []);

  function start() {
    setFinished('');
    if (mode !== 'stopwatch') audio.current ??= new AudioContext();
    clock.start();
  }
  function reset() { clock.reset(); setLaps([]); setPhase(0); setFinished(''); }
  const field = (label: string, value: string, max: number, change: (value: string) => void) =>
    <TextInput key={label} label={label} type="number" min={0} max={max} inputMode="numeric" value={value} disabled={!untouched} onChange={(event) => change(event.currentTarget.value)} />;

  return <>
    {mode === 'countdown-timer' && <div className="tool-options">
      {field(t('stopwatch.hours'), length.hours, 99, (hours) => setLength({ ...length, hours }))}
      {field(t('stopwatch.minutes'), length.minutes, 59, (value) => setLength({ ...length, minutes: value }))}
      {field(t('stopwatch.seconds'), length.seconds, 59, (seconds) => setLength({ ...length, seconds }))}
    </div>}
    {mode === 'pomodoro-timer' && <div className="tool-options">
      {field(t('stopwatch.work'), plan.work, 180, (work) => setPlan({ ...plan, work }))}
      {field(t('stopwatch.short'), plan.short, 180, (short) => setPlan({ ...plan, short }))}
      {field(t('stopwatch.long'), plan.long, 180, (long) => setPlan({ ...plan, long }))}
    </div>}
    <div className="clock-face">
      {mode === 'pomodoro-timer' && <p className="clock-phase">{t(`stopwatch.phase.${kind}`)} · {t('stopwatch.round', { count: Math.floor(phase / 2) + 1 })}</p>}
      <p className="clock-time" role="timer" aria-label={t('stopwatch.time')}>{shown}</p>
      <p role="status" className="clock-finished">{finished}</p>
    </div>
    <div className="actions">
      <Button type="button" leftSection={clock.running ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
        disabled={mode === 'countdown-timer' && total === 0} onClick={clock.running ? clock.pause : start}>{t(clock.running ? 'stopwatch.pause' : untouched ? 'stopwatch.start' : 'stopwatch.resume')}</Button>
      {mode === 'stopwatch' && <Button type="button" variant="default" leftSection={<Flag size={16} aria-hidden="true" />} disabled={!clock.running}
        onClick={() => setLaps((current) => [clock.elapsed, ...current].slice(0, 500))}>{t('stopwatch.lap')}</Button>}
      {mode === 'pomodoro-timer' && <Button type="button" variant="default" leftSection={<SkipForward size={16} aria-hidden="true" />}
        onClick={() => { setPhase(nextPhase(phase)); setFinished(''); clock.reset(clock.running); }}>{t('stopwatch.skip')}</Button>}
      <Button type="button" variant="default" leftSection={<RotateCcw size={16} aria-hidden="true" />} disabled={untouched && phase === 0 && !laps.length} onClick={reset}>{t('stopwatch.reset')}</Button>
    </div>
    {mode !== 'stopwatch' && <div className="checkbox-group"><Checkbox label={t('stopwatch.sound')} checked={sound} onChange={(event) => setSound(event.currentTarget.checked)} /></div>}
    {laps.length > 0 && <div className="table-scroll quick-table" tabIndex={0} role="region" aria-label={t('stopwatch.laps')}><Table striped withTableBorder>
      <Table.Thead><Table.Tr><Table.Th>{t('stopwatch.lap')}</Table.Th><Table.Th>{t('stopwatch.lapTime')}</Table.Th><Table.Th>{t('stopwatch.total')}</Table.Th></Table.Tr></Table.Thead>
      <Table.Tbody>{laps.map((time, index) => <Table.Tr key={laps.length - index}><Table.Td>{laps.length - index}</Table.Td><Table.Td>{formatClock(time - (laps[index + 1] ?? 0), true)}</Table.Td><Table.Td>{formatClock(time, true)}</Table.Td></Table.Tr>)}</Table.Tbody>
    </Table></div>}
  </>;
}

export default function Stopwatch() {
  const t = useT();
  const preset = useContext(ToolPresetContext).mode;
  const mode = modes.find((id) => id === preset) ?? 'stopwatch';
  return <Paper className="panel">
    <div className="tool-options quick-mode"><Select label={t('quick.mode')} value={mode} data={modes.map((id) => ({ value: id, label: t(entryNameKey(id)) }))}
      onChange={(id) => { if (id) replaceRoute({ page: id, query: '' }); }} /></div>
    <Clock key={mode} mode={mode} />
  </Paper>;
}

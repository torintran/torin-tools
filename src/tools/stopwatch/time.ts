/** `1:05:09.42`, or `05:09` without tenths. Countdowns round up so 0 shows only at the end. */
export function formatClock(ms: number, hundredths = false) {
  const value = Math.max(0, hundredths ? Math.floor(ms / 10) : Math.ceil(ms / 1000) * 100), seconds = Math.floor(value / 100);
  const two = (number: number) => String(number).padStart(2, '0'), hours = Math.floor(seconds / 3600);
  return (hours ? hours + ':' : '') + two(Math.floor(seconds / 60) % 60) + ':' + two(seconds % 60) + (hundredths ? '.' + two(value % 100) : '');
}
/** Pomodoro round: work and short breaks take turns, with a long break after every fourth work round. */
export const nextPhase = (phase: number) => (phase + 1) % 8;
export const phaseKind = (phase: number) => phase === 7 ? 'long' : phase % 2 ? 'short' : 'work';

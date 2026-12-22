export const clampBpm = (value: number) => Math.min(400, Math.max(20, Math.round(value) || 20));
/** Beats a minute from the times of taps in milliseconds; needs two taps. */
export const tappedBpm = (taps: readonly number[]) => taps.length < 2 || taps[taps.length - 1] === taps[0] ? undefined : 60_000 * (taps.length - 1) / (taps[taps.length - 1] - taps[0]);
/** Italian tempo mark. */
export const tempoName = (bpm: number) => ([[40, 'Grave'], [60, 'Largo'], [66, 'Larghetto'], [76, 'Adagio'], [108, 'Andante'], [120, 'Moderato'], [156, 'Allegro'], [176, 'Vivace'], [200, 'Presto']] as const).find(([limit]) => bpm < limit)?.[1] ?? 'Prestissimo';

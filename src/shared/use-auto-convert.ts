import { useDeferredValue, useEffect, useMemo, useState, type DependencyList } from 'react';

/** From this many characters, auto mode waits until typing pauses, so each keystroke does not re-run a slow conversion. */
export const largeInputLength = 100_000;
const settleMs = 300;

/**
 * Shared auto/manual conversion state.
 * Auto mode recomputes from a deferred copy of the input; manual mode keeps the last explicit run.
 * Running with blank input sets `emptyPrompt` (a neutral hint) instead of producing an error.
 * Large inputs (see `largeInputLength`) are converted once typing pauses for `settleMs`.
 * `deps` lists every option that `compute` reads.
 */
export function useAutoConvert<R>(input: string, compute: (value: string) => R, deps: DependencyList, initialAuto = true) {
  const [auto, setAutoState] = useState(initialAuto);
  const [manual, setManual] = useState<R>();
  const [emptyPrompt, setEmptyPrompt] = useState(false);
  const deferred = useDeferredValue(input);
  const [settled, setSettled] = useState('');
  const large = deferred.length >= largeInputLength;
  useEffect(() => {
    if (!auto || !large) {
      setSettled(''); // Do not keep a large earlier input alive.
      return;
    }
    const timer = setTimeout(() => setSettled(deferred), settleMs);
    return () => clearTimeout(timer);
  }, [auto, large, deferred]);
  const source = large ? settled : deferred;
  const autoResult = useMemo(() => auto && source ? compute(source) : undefined, [auto, source, ...deps]);
  const result = auto ? input === source ? autoResult : undefined : manual;

  return {
    auto,
    result,
    emptyPrompt: emptyPrompt && !input,
    setAuto(next: boolean) { setAutoState(next); setManual(undefined); setEmptyPrompt(false); },
    /** Run once in manual mode. `override` lets a one-click fix run with the option it just changed. */
    run(override?: (value: string) => R): R | undefined {
      if (!input) { setManual(undefined); setEmptyPrompt(true); return; }
      const value = (override ?? compute)(input);
      setManual(value);
      setEmptyPrompt(false);
      return value;
    },
    reset() { setManual(undefined); setEmptyPrompt(false); },
  };
}

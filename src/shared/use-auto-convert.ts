import { useDeferredValue, useMemo, useState, type DependencyList } from 'react';

/**
 * Shared auto/manual conversion state.
 * Auto mode recomputes from a deferred copy of the input; manual mode keeps the last explicit run.
 * Running with blank input sets `emptyPrompt` (a neutral hint) instead of producing an error.
 * `deps` lists every option that `compute` reads.
 */
export function useAutoConvert<R>(input: string, compute: (value: string) => R, deps: DependencyList, initialAuto = true) {
  const [auto, setAutoState] = useState(initialAuto);
  const [manual, setManual] = useState<R>();
  const [emptyPrompt, setEmptyPrompt] = useState(false);
  const deferred = useDeferredValue(input);
  const autoResult = useMemo(() => auto && deferred ? compute(deferred) : undefined, [auto, deferred, ...deps]);
  const result = auto ? input === deferred ? autoResult : undefined : manual;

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
